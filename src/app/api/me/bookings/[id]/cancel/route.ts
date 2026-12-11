import { NextResponse } from "next/server";
import { authorize, conflict, notFound, parseId } from "@/lib/api";
import { sessionFromRequest } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { GUEST_BOOKING_SELECT } from "@/server/public-booking";

/** A signed-in guest cancels one of their own upcoming bookings. */
export const POST = authorize("account.own", async (request: Request, ctx: RouteContext<"/api/me/bookings/[id]/cancel">) => {
  const id = parseId((await ctx.params).id, "Booking");
  const { customerId } = sessionFromRequest(request)!;
  // Ownership check: the booking must belong to the signed-in guest.
  const row = await queryOne<{ status: string; starts_at: Date }>(
    "SELECT status, starts_at FROM reservations WHERE id = $1 AND customer_id = $2",
    [id, customerId],
  );
  if (!row) throw notFound("Booking");
  if (!["pending", "confirmed"].includes(row.status) || row.starts_at.getTime() < Date.now()) {
    throw conflict("This booking can no longer be cancelled online. Please call the restaurant.");
  }
  await queryOne("UPDATE reservations SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1 RETURNING id", [id]);
  return NextResponse.json(await queryOne(`${GUEST_BOOKING_SELECT} WHERE r.id = $1`, [id]));
});
