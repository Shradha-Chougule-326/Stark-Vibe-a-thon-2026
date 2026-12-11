import { NextResponse } from "next/server";
import { authorize } from "@/lib/api";
import { sessionFromRequest } from "@/lib/auth";
import { query } from "@/lib/db";
import { GUEST_BOOKING_SELECT } from "@/server/public-booking";

/** A signed-in guest's own bookings: upcoming first (soonest first), then past (latest first). */
export const GET = authorize("account.own", async (request: Request) => {
  const { customerId } = sessionFromRequest(request)!;
  const rows = await query(
    `${GUEST_BOOKING_SELECT}
      WHERE r.customer_id = $1
      ORDER BY (r.status IN ('pending', 'confirmed') AND r.starts_at >= NOW()) DESC,
               CASE WHEN r.status IN ('pending', 'confirmed') AND r.starts_at >= NOW() THEN r.starts_at END ASC,
               r.starts_at DESC
      LIMIT 50`,
    [customerId],
  );
  return NextResponse.json(rows);
});
