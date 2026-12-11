import { NextResponse } from "next/server";
import { conflict, authorize, notFound, parseId, parseOrThrow, readJson } from "@/lib/api";
import { query, queryOne, withTransaction } from "@/lib/db";
import { waitlistActionSchema } from "@/lib/validation";
import { lockTableForParty } from "@/server/services";
import { findFreeTables } from "@/server/tables";

/** notify | cancel | seat (creates a walk-in reservation on the chosen table). */
export const POST = authorize("service.run", async (request: Request, ctx: RouteContext<"/api/waitlist/[id]">) => {
  const id = parseId((await ctx.params).id, "Waitlist entry");
  const body = parseOrThrow(waitlistActionSchema, await readJson(request));

  const result = await withTransaction(async (client) => {
    const entry = await queryOne<{ status: string; customer_id: number; party_size: number; notes: string | null; preferred_area_id: number | null }>(
      "SELECT status, customer_id, party_size, notes, preferred_area_id FROM waitlist_entries WHERE id = $1 FOR UPDATE",
      [id],
      client,
    );
    if (!entry) throw notFound("Waitlist entry");
    if (!["waiting", "notified"].includes(entry.status)) {
      throw conflict(`This group is already ${entry.status === "seated" ? "seated" : "off the waiting list"}.`);
    }

    if (body.action === "notify") {
      await query("UPDATE waitlist_entries SET status = 'notified', notified_at = NOW() WHERE id = $1", [id], client);
      return { id, status: "notified" };
    }
    if (body.action === "cancel") {
      await query("UPDATE waitlist_entries SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1", [id], client);
      return { id, status: "cancelled" };
    }

    // seat — at the chosen table, or automatically at the best free table (preferred area first)
    let tableId = body.tableId ?? null;
    if (!tableId) {
      const now = new Date();
      const [best] = await findFreeTables(client, {
        partySize: entry.party_size,
        startsAt: now,
        endsAt: new Date(now.getTime() + body.durationMinutes * 60_000),
        seatNow: true,
        preferredAreaId: entry.preferred_area_id,
      });
      if (!best) {
        throw conflict(`No table for ${entry.party_size} people is free right now. Please wait until a table is cleared.`);
      }
      tableId = best.id;
    }
    const table = await lockTableForParty(client, tableId, entry.party_size, true);
    const reservation = await queryOne<{ id: number }>(
      `INSERT INTO reservations
         (customer_id, table_id, party_size, starts_at, ends_at, status, source, special_requests, seated_at)
       VALUES ($1, $2, $3, NOW(), NOW() + make_interval(mins => $4), 'seated', 'walk_in', $5, NOW())
       RETURNING id`,
      [entry.customer_id, tableId, entry.party_size, body.durationMinutes, entry.notes],
      client,
    );
    await query("UPDATE restaurant_tables SET status = 'occupied' WHERE id = $1", [tableId], client);
    await query(
      "UPDATE waitlist_entries SET status = 'seated', seated_at = NOW(), reservation_id = $2 WHERE id = $1",
      [id, reservation!.id],
      client,
    );
    return { id, status: "seated", reservationId: reservation!.id, tableNumber: table.tableNumber };
  });
  return NextResponse.json(result);
});
