import { NextResponse } from "next/server";
import { authorize, parseOrThrow } from "@/lib/api";
import { query } from "@/lib/db";
import type { RestaurantTable } from "@/lib/types";
import { availabilityQuerySchema } from "@/lib/validation";
import { TABLE_SELECT } from "@/server/sql";

/**
 * Tables that can take a party of `partySize` for [startsAt, startsAt + durationMinutes),
 * smallest suitable table first. `seatNow=true` also requires the table to be free right now.
 */
export const GET = authorize("bookings.manage", async (request: Request) => {
  const params = Object.fromEntries(new URL(request.url).searchParams);
  const q = parseOrThrow(availabilityQuerySchema, params);
  const startsAt = new Date(q.startsAt);
  const endsAt = new Date(startsAt.getTime() + q.durationMinutes * 60_000);

  const rows = await query<RestaurantTable & { goodFit: boolean }>(
    `${TABLE_SELECT}
      WHERE t.is_active AND a.is_active
        AND t.status <> 'out_of_service'
        AND t.max_capacity >= $1
        AND ($4::boolean = FALSE OR t.status = 'available')
        AND NOT EXISTS (
          SELECT 1 FROM reservations r
           WHERE r.table_id = t.id
             AND r.status IN ('pending', 'confirmed', 'seated')
             AND ($5::int IS NULL OR r.id <> $5)
             AND tstzrange(r.starts_at, r.ends_at, '[)') && tstzrange($2, $3, '[)')
        )
      ORDER BY t.max_capacity, a.sort_order, t.table_number`,
    [q.partySize, startsAt, endsAt, q.seatNow, q.excludeReservationId ?? null],
  );
  return NextResponse.json(rows.map((t) => ({ ...t, goodFit: t.minCapacity <= q.partySize })));
});
