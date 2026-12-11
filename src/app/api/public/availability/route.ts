import { NextResponse } from "next/server";
import { handle, parseOrThrow } from "@/lib/api";
import { RESTAURANT } from "@/lib/restaurant-config";
import { availabilitySchema } from "@/server/public-booking";
import { availabilityFor } from "@/server/slots";

/** Public: which times have a free table for this many people, on this date, in this seating area. */
export const GET = handle(async (request: Request) => {
  const { date, partySize, areaId } = parseOrThrow(availabilitySchema, Object.fromEntries(new URL(request.url).searchParams));
  const slots = await availabilityFor(date, partySize, areaId);
  return NextResponse.json({ slots, diningMinutes: RESTAURANT.diningMinutes });
});
