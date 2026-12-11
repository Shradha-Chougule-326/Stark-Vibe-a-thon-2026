import { NextResponse } from "next/server";
import { conflict, authorize, notFound, parseId, parseOrThrow, readJson } from "@/lib/api";
import { queryOne, withTransaction } from "@/lib/db";
import { reservationInputSchema } from "@/lib/validation";
import { bookingFeeFor, getReservation, lockTableForParty, upsertCustomer } from "@/server/services";

export const GET = authorize("bookings.manage", async (_request: Request, ctx: RouteContext<"/api/reservations/[id]">) => {
  const id = parseId((await ctx.params).id, "Reservation");
  return NextResponse.json(await getReservation(id));
});

/** Edit an upcoming (pending/confirmed) reservation. Status changes go through /action. */
export const PUT = authorize("bookings.manage", async (request: Request, ctx: RouteContext<"/api/reservations/[id]">) => {
  const id = parseId((await ctx.params).id, "Reservation");
  const input = parseOrThrow(reservationInputSchema, await readJson(request));
  const startsAt = new Date(input.startsAt);
  const endsAt = new Date(startsAt.getTime() + input.durationMinutes * 60_000);

  const updated = await withTransaction(async (client) => {
    const current = await queryOne<{ status: string }>(
      "SELECT status FROM reservations WHERE id = $1 FOR UPDATE",
      [id],
      client,
    );
    if (!current) throw notFound("Reservation");
    if (!["pending", "confirmed"].includes(current.status)) {
      throw conflict("Only upcoming bookings can be changed. This one is already seated, finished or cancelled.");
    }
    const customerId = await upsertCustomer(client, input.customer);
    if (input.tableId) await lockTableForParty(client, input.tableId, input.partySize, false);
    await client.query(
      `UPDATE reservations
          SET customer_id = $2, table_id = $3, party_size = $4, starts_at = $5, ends_at = $6,
              status = $7, source = $8, special_requests = $9,
              booking_fee = $10,
              -- Keep a payment already made; otherwise the amount is due (or not needed at all).
              payment_status = CASE WHEN $10 = 0 THEN 'not_required'
                                    WHEN payment_status IN ('submitted', 'verified') THEN payment_status
                                    ELSE 'due' END::payment_status
        WHERE id = $1`,
      [id, customerId, input.tableId ?? null, input.partySize, startsAt, endsAt, input.status, input.source, input.specialRequests,
       await bookingFeeFor(client, input.tableId, input.source)],
    );
    return getReservation(id, client);
  });
  return NextResponse.json(updated);
});
