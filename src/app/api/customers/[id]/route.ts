import { NextResponse } from "next/server";
import { conflict, authorize, notFound, parseId, parseOrThrow, readJson } from "@/lib/api";
import { query, queryOne } from "@/lib/db";
import type { Customer, Reservation } from "@/lib/types";
import { customerInputSchema } from "@/lib/validation";
import { CUSTOMER_SELECT, RESERVATION_SELECT } from "@/server/sql";

/** Customer profile with full reservation history. */
export const GET = authorize("guests.view", async (_request: Request, ctx: RouteContext<"/api/customers/[id]">) => {
  const id = parseId((await ctx.params).id, "Customer");
  const [customer, reservations] = await Promise.all([
    queryOne<Customer>(`${CUSTOMER_SELECT} WHERE c.id = $1 GROUP BY c.id`, [id]),
    query<Reservation>(`${RESERVATION_SELECT} WHERE r.customer_id = $1 ORDER BY r.starts_at DESC`, [id]),
  ]);
  if (!customer) throw notFound("Customer");
  return NextResponse.json({ ...customer, reservations });
});

export const PUT = authorize("guests.edit", async (request: Request, ctx: RouteContext<"/api/customers/[id]">) => {
  const id = parseId((await ctx.params).id, "Customer");
  const input = parseOrThrow(customerInputSchema, await readJson(request));
  const row = await queryOne<{ id: number }>(
    "UPDATE customers SET full_name = $2, phone = $3, email = $4, notes = $5 WHERE id = $1 RETURNING id",
    [id, input.fullName, input.phone, input.email, input.notes],
  );
  if (!row) throw notFound("Customer");
  return NextResponse.json(row);
});

export const DELETE = authorize("guests.delete", async (_request: Request, ctx: RouteContext<"/api/customers/[id]">) => {
  const id = parseId((await ctx.params).id, "Customer");
  const used = await queryOne<{ count: number }>(
    `SELECT (SELECT COUNT(*) FROM reservations WHERE customer_id = $1)
          + (SELECT COUNT(*) FROM waitlist_entries WHERE customer_id = $1) AS count`,
    [id],
  );
  if (used && Number(used.count) > 0) {
    throw conflict("This guest has past bookings, so they can't be deleted.");
  }
  const row = await queryOne<{ id: number }>("DELETE FROM customers WHERE id = $1 RETURNING id", [id]);
  if (!row) throw notFound("Customer");
  return new Response(null, { status: 204 });
});
