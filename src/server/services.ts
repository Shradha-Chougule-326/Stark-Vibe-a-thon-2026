import type { PoolClient } from "pg";
import { conflict, HttpError, notFound } from "@/lib/api";
import { query, queryOne } from "@/lib/db";
import type { Reservation, ReservationStatus, RestaurantTable } from "@/lib/types";
import type { CustomerInput, ReservationAction } from "@/lib/validation";
import { feeForTableSql, RESERVATION_SELECT, TABLE_SELECT } from "./sql";
import { findFreeTables } from "./tables";

/** Find a customer by phone (the unique key) or create them; keeps existing email/notes if not supplied. */
export async function upsertCustomer(client: PoolClient, input: CustomerInput): Promise<number> {
  const row = await queryOne<{ id: number }>(
    `INSERT INTO customers (full_name, phone, email, notes)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (phone) DO UPDATE
        SET full_name = EXCLUDED.full_name,
            email     = COALESCE(EXCLUDED.email, customers.email),
            notes     = COALESCE(EXCLUDED.notes, customers.notes)
     RETURNING id`,
    [input.fullName, input.phone, input.email, input.notes],
    client,
  );
  return row!.id;
}

/**
 * Locks the table row and checks it can take the party.
 * `mustBeFreeNow` additionally requires status = available (used when seating).
 */
export async function lockTableForParty(
  client: PoolClient,
  tableId: number,
  partySize: number,
  mustBeFreeNow: boolean,
): Promise<RestaurantTable> {
  const table = await queryOne<RestaurantTable>(`${TABLE_SELECT} WHERE t.id = $1 FOR UPDATE OF t`, [tableId], client);
  if (!table) throw notFound("Table");
  if (!table.isActive) throw conflict(`Table ${table.tableNumber} is not in use any more. Please choose another table.`);
  if (table.status === "out_of_service") throw conflict(`Table ${table.tableNumber} is marked "not in use" right now. Please choose another table.`);
  if (partySize > table.maxCapacity) {
    throw conflict(`Table ${table.tableNumber} has only ${table.maxCapacity} seats, but this group has ${partySize} people. Please choose a bigger table.`);
  }
  if (mustBeFreeNow && table.status !== "available") {
    throw conflict(`Table ${table.tableNumber} is not free right now (${table.status === "occupied" ? "guests are seated" : table.status === "cleaning" ? "it is being cleaned" : "not in use"}). Please choose another table.`);
  }
  return table;
}

export async function getReservation(id: number, client?: PoolClient): Promise<Reservation> {
  const row = await queryOne<Reservation>(`${RESERVATION_SELECT} WHERE r.id = $1`, [id], client);
  if (!row) throw notFound("Reservation");
  return row;
}

/** Booking amount for a table: its area's fixed fee, or 0 for walk-ins and bookings without a table. */
export async function bookingFeeFor(client: PoolClient, tableId: number | null | undefined, source: string): Promise<number> {
  if (!tableId || source === "walk_in") return 0;
  const row = await queryOne<{ fee: number }>(
    "SELECT a.booking_fee::float8 AS fee FROM restaurant_tables t JOIN dining_areas a ON a.id = t.area_id WHERE t.id = $1",
    [tableId],
    client,
  );
  return row?.fee ?? 0;
}

/** Which statuses each action may start from. */
const ALLOWED_FROM: Record<ReservationAction, ReservationStatus[]> = {
  confirm: ["pending"],
  seat: ["pending", "confirmed"],
  complete: ["seated"],
  cancel: ["pending", "confirmed"],
  no_show: ["pending", "confirmed"],
  mark_paid: ["pending", "confirmed", "seated", "completed"],
};

const ACTION_LABEL: Record<ReservationAction, string> = {
  confirm: "confirmed",
  seat: "seated",
  complete: "completed",
  cancel: "cancelled",
  no_show: "marked as \"didn't come\"",
  mark_paid: "marked as paid",
};

const STATUS_WORD: Record<ReservationStatus, string> = {
  pending: "waiting for confirmation",
  confirmed: "confirmed",
  seated: "seated",
  completed: "finished",
  cancelled: "cancelled",
  no_show: "marked as \"didn't come\"",
};

export async function applyReservationAction(
  client: PoolClient,
  id: number,
  action: ReservationAction,
  tableIdOverride?: number,
): Promise<void> {
  const current = await queryOne<{ status: ReservationStatus; table_id: number | null; party_size: number; starts_at: Date; ends_at: Date }>(
    "SELECT status, table_id, party_size, starts_at, ends_at FROM reservations WHERE id = $1 FOR UPDATE",
    [id],
    client,
  );
  if (!current) throw notFound("Reservation");
  if (!ALLOWED_FROM[action].includes(current.status)) {
    throw conflict(`This booking is already ${STATUS_WORD[current.status]}, so it can't be ${ACTION_LABEL[action]}.`);
  }

  switch (action) {
    case "confirm":
      await query("UPDATE reservations SET status = 'confirmed' WHERE id = $1", [id], client);
      return;

    case "cancel":
      await query("UPDATE reservations SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1", [id], client);
      return;

    case "no_show":
      if (current.starts_at.getTime() > Date.now()) {
        throw new HttpError(422, "You can mark \"didn't come\" only after the booking time has passed.");
      }
      await query("UPDATE reservations SET status = 'no_show' WHERE id = $1", [id], client);
      return;

    case "seat": {
      // One-click seating: use the chosen table, else the booked table if it's free now,
      // else the best free table for the group.
      let tableId = tableIdOverride ?? null;
      if (!tableId) {
        const minutes = Math.max(30, Math.round((current.ends_at.getTime() - current.starts_at.getTime()) / 60_000));
        const now = new Date();
        const free = await findFreeTables(client, {
          partySize: current.party_size,
          startsAt: now,
          endsAt: new Date(now.getTime() + minutes * 60_000),
          seatNow: true,
          excludeReservationId: id,
        });
        tableId = free.find((t) => t.id === current.table_id)?.id ?? free[0]?.id ?? null;
        if (!tableId) {
          throw conflict(
            `No table for ${current.party_size} people is free right now. Add the guests to the waiting list, or free up a table first.`,
          );
        }
      }
      await lockTableForParty(client, tableId, current.party_size, true);
      // Guests who arrive early start their slot now, keeping the booked duration.
      await query(
        `UPDATE reservations
            SET status = 'seated',
                table_id = $2,
                seated_at = NOW(),
                -- A booking made without a table gets its area's amount once it is seated.
                booking_fee = CASE WHEN booking_fee = 0 THEN ${feeForTableSql("$2::int", "source")} ELSE booking_fee END,
                ends_at = CASE WHEN starts_at > NOW() THEN NOW() + (ends_at - starts_at) ELSE ends_at END,
                starts_at = LEAST(starts_at, NOW())
          WHERE id = $1`,
        [id, tableId],
        client,
      );
      await query("UPDATE restaurant_tables SET status = 'occupied' WHERE id = $1", [tableId], client);
      // An amount added at seating time is still to be paid.
      await query(
        "UPDATE reservations SET payment_status = 'due' WHERE id = $1 AND booking_fee > 0 AND payment_status = 'not_required'",
        [id],
        client,
      );
      return;
    }

    case "mark_paid": {
      const pay = await queryOne<{ booking_fee: number; payment_status: string }>(
        "SELECT booking_fee::float8 AS booking_fee, payment_status FROM reservations WHERE id = $1",
        [id],
        client,
      );
      if (!pay || pay.booking_fee <= 0) throw conflict("This booking has no booking amount to pay.");
      if (pay.payment_status === "verified") throw conflict("This booking amount is already marked as paid.");
      await query("UPDATE reservations SET payment_status = 'verified', paid_at = NOW() WHERE id = $1", [id], client);
      return;
    }

    case "complete":
      // Shorten the booking to the real finish time so the table frees up for later bookings.
      await query(
        `UPDATE reservations
            SET status = 'completed',
                completed_at = NOW(),
                ends_at = LEAST(ends_at, GREATEST(NOW(), starts_at + INTERVAL '1 minute'))
          WHERE id = $1`,
        [id],
        client,
      );
      if (current.table_id) {
        await query(
          "UPDATE restaurant_tables SET status = 'cleaning' WHERE id = $1 AND status = 'occupied'",
          [current.table_id],
          client,
        );
      }
      return;
  }
}
