import { NextResponse } from "next/server";
import { z } from "zod";
import { conflict, handle, notFound, parseId, parseOrThrow, readJson } from "@/lib/api";
import { queryOne } from "@/lib/db";
import { phoneSchema } from "@/lib/validation";
import { GUEST_BOOKING_SELECT } from "@/server/public-booking";

/** Public: a guest cancels their own upcoming booking (phone must match). */
export const POST = handle(async (request: Request, ctx: RouteContext<"/api/public/bookings/[id]/cancel">) => {
  const id = parseId((await ctx.params).id, "Booking");
  const { phone } = parseOrThrow(z.object({ phone: phoneSchema }), await readJson(request));
  const row = await queryOne<{ status: string; starts_at: Date }>(
    `SELECT r.status, r.starts_at FROM reservations r JOIN customers c ON c.id = r.customer_id WHERE r.id = $1 AND c.phone = $2`,
    [id, phone],
  );
  if (!row) throw notFound("Booking");
  if (!["pending", "confirmed"].includes(row.status) || row.starts_at.getTime() < Date.now()) {
    throw conflict("This booking can no longer be cancelled online. Please call the restaurant.");
  }
  await queryOne("UPDATE reservations SET status = 'cancelled', cancelled_at = NOW() WHERE id = $1 RETURNING id", [id]);
  return NextResponse.json(await queryOne(`${GUEST_BOOKING_SELECT} WHERE r.id = $1`, [id]));
});
