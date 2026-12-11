import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize, HttpError, parseOrThrow, readJson } from "@/lib/api";
import { query, withTransaction } from "@/lib/db";
import { RESERVATION_STATUSES, type Reservation } from "@/lib/types";
import { reservationInputSchema } from "@/lib/validation";
import { applyReservationAction, bookingFeeFor, getReservation, lockTableForParty, upsertCustomer } from "@/server/services";
import { RESERVATION_SELECT } from "@/server/sql";

const listQuerySchema = z.object({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
  status: z.enum([...RESERVATION_STATUSES, "all"]).default("all"),
  q: z.string().trim().max(100).default(""),
});

/** Reservations starting within [from, to), optionally filtered by status and a name/phone search. */
export const GET = authorize("bookings.manage", async (request: Request) => {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const { from, to, status, q } = parseOrThrow(listQuerySchema, params);
  const rows = await query<Reservation>(
    `${RESERVATION_SELECT}
      WHERE r.starts_at >= $1 AND r.starts_at < $2
        AND ($3 = 'all' OR r.status::text = $3)
        AND ($4 = '' OR c.full_name ILIKE '%' || $4 || '%' OR c.phone LIKE '%' || $5 || '%')
      ORDER BY r.starts_at, r.id`,
    [from, to, status, q, q.replace(/[\s-]/g, "")],
  );
  return NextResponse.json(rows);
});

export const POST = authorize("bookings.manage", async (request: Request) => {
  const input = parseOrThrow(reservationInputSchema, await readJson(request));
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);

  const created = await withTransaction(async (client) => {
    const customerId = await upsertCustomer(client, input.customer);
    if (input.seatNow && !input.tableId) {
      throw new HttpError(422, "Please choose a table for this walk-in guest.", { tableId: ["Choose a table"] });
    }
    if (input.tableId) await lockTableForParty(client, input.tableId, input.partySize, false);
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO reservations (customer_id, table_id, party_size, starts_at, ends_at, status, source, special_requests, booking_fee, payment_status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CASE WHEN $9 > 0 THEN 'due' ELSE 'not_required' END::payment_status) RETURNING id`,
      [customerId, input.tableId ?? null, input.partySize, startsAt, endsAt, input.status, input.source, input.specialRequests,
       await bookingFeeFor(client, input.tableId, input.source)],
    );
    if (input.seatNow) await applyReservationAction(client, rows[0].id, "seat");
    return getReservation(rows[0].id, client);
  });
  return NextResponse.json(created, { status: 201 });
});
