import { NextResponse } from "next/server";
import { conflict, handle, HttpError, notFound, parseOrThrow, readJson } from "@/lib/api";
import { sessionFromRequest } from "@/lib/auth";
import { queryOne, withTransaction } from "@/lib/db";
import { RESTAURANT } from "@/lib/restaurant-config";
import { GUEST_BOOKING_SELECT, guestBookingSchema, lookupSchema } from "@/server/public-booking";
import { upsertCustomer } from "@/server/services";
import { isValidSlot } from "@/server/slots";
import { feeForTableSql } from "@/server/sql";
import { findFreeTables } from "@/server/tables";

/** Public: a guest books a table. The best free table is assigned automatically. */
export const POST = handle(async (request: Request) => {
  const input = parseOrThrow(guestBookingSchema, await readJson(request));
  const startsAt = new Date(input.startsAt);
  if (!isValidSlot(startsAt) || startsAt.getTime() < Date.now() + RESTAURANT.minNoticeMinutes * 60_000) {
    throw new HttpError(422, "Please choose one of the available times.", { startsAt: ["Please choose one of the available times"] });
  }
  const endsAt = new Date(startsAt.getTime() + RESTAURANT.diningMinutes * 60_000);

  // Signed-in guests book as themselves; everyone else gives name and phone.
  const session = sessionFromRequest(request);
  const accountCustomerId = session?.role === "customer" ? session.customerId : null;
  if (!accountCustomerId && !input.customer) {
    throw new HttpError(422, "Please enter your name and phone number.", { "customer.fullName": ["Please enter your name"] });
  }

  const reference = await withTransaction(async (client) => {
    const customerId = accountCustomerId ?? (await upsertCustomer(client, input.customer!));
    const duplicate = await queryOne<{ id: number }>(
      `SELECT id FROM reservations WHERE customer_id = $1 AND starts_at = $2 AND status IN ('pending', 'confirmed')`,
      [customerId, startsAt],
      client,
    );
    if (duplicate) throw conflict(`You already have a booking at this time (booking number ${duplicate.id}).`);

    // Try the best tables in order; the database rejects any overlap, so a race just moves on to the next table.
    const area = await queryOne<{ name: string }>("SELECT name FROM dining_areas WHERE id = $1 AND is_active", [input.areaId], client);
    if (!area) throw new HttpError(422, "Please choose one of the seating areas.", { areaId: ["Please choose where you would like to sit"] });
    const tables = await findFreeTables(client, { partySize: input.partySize, startsAt, endsAt, onlyAreaId: input.areaId });
    for (const table of tables) {
      await client.query("SAVEPOINT try_table");
      try {
        const { rows } = await client.query<{ id: number }>(
          `INSERT INTO reservations (customer_id, table_id, party_size, starts_at, ends_at, status, source, special_requests, booking_fee)
           VALUES ($1, $2, $3, $4, $5, 'confirmed', 'online', $6, ${feeForTableSql("$2::int", "'online'")}) RETURNING id`,
          [customerId, table.id, input.partySize, startsAt, endsAt, input.specialRequests],
        );
        return rows[0].id;
      } catch (err) {
        await client.query("ROLLBACK TO SAVEPOINT try_table");
        if ((err as { code?: string }).code !== "23P01") throw err;
      }
    }
    throw conflict(`Sorry, ${area.name} is now fully booked at this time. Please choose another time or seating area.`);
  });

  const booking = await queryOne(`${GUEST_BOOKING_SELECT} WHERE r.id = $1`, [reference]);
  return NextResponse.json(booking, { status: 201 });
});

/** Public: find your booking with phone number + booking number. */
export const GET = handle(async (request: Request) => {
  const { phone, reference } = parseOrThrow(lookupSchema, Object.fromEntries(new URL(request.url).searchParams));
  const booking = await queryOne(`${GUEST_BOOKING_SELECT} WHERE r.id = $1 AND c.phone = $2`, [reference, phone]);
  if (!booking) throw notFound("Booking");
  return NextResponse.json(booking);
});
