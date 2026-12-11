import { NextResponse } from "next/server";
import { handle, parseOrThrow } from "@/lib/api";
import { query } from "@/lib/db";
import type { PublicArea } from "@/lib/types";
import { areasQuerySchema } from "@/server/public-booking";
import { availabilityFor } from "@/server/slots";

/** Public: seating areas guests can choose, with the fixed booking amount and free times on that day. */
export const GET = handle(async (request: Request) => {
  const { date, partySize } = parseOrThrow(areasQuerySchema, Object.fromEntries(new URL(request.url).searchParams));
  const areas = await query<Omit<PublicArea, "freeTimes">>(
    `SELECT a.id, a.name, a.description, a.booking_fee::float8 AS "bookingFee", a.image_path AS "imagePath", MAX(t.max_capacity)::int AS "maxGroup"
       FROM dining_areas a
       JOIN restaurant_tables t ON t.area_id = a.id AND t.is_active AND t.status <> 'out_of_service'
      WHERE a.is_active
      GROUP BY a.id
      ORDER BY a.sort_order, a.name`,
  );
  const withTimes = await Promise.all(
    areas.map(async (a) => ({ ...a, freeTimes: (await availabilityFor(date, partySize, a.id)).filter((s) => s.available).length })),
  );
  return NextResponse.json(withTimes);
});
