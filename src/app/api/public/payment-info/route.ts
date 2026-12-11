import { NextResponse } from "next/server";
import { connection } from "next/server";
import { RESTAURANT } from "@/lib/restaurant-config";

/** Placeholder that can't receive money (no real bank uses "@example"). */
const DEMO_UPI_ID = "set-your-upi-id@example";

/** Public: where guests send the booking amount by UPI. Set UPI_ID and UPI_PAYEE_NAME in .env. */
export async function GET() {
  await connection();
  const upiId = process.env.UPI_ID?.trim() || DEMO_UPI_ID;
  return NextResponse.json({
    upiId,
    payeeName: process.env.UPI_PAYEE_NAME?.trim() || RESTAURANT.hotelName,
    demo: upiId === DEMO_UPI_ID,
  });
}
