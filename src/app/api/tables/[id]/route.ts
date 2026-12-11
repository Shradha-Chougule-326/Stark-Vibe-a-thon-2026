import { NextResponse } from "next/server";
import { conflict, authorize, notFound, parseId, parseOrThrow, readJson } from "@/lib/api";
import { queryOne } from "@/lib/db";
import { tableInputSchema } from "@/lib/validation";

export const PUT = authorize("setup.manage", async (request: Request, ctx: RouteContext<"/api/tables/[id]">) => {
  const id = parseId((await ctx.params).id, "Table");
  const input = parseOrThrow(tableInputSchema, await readJson(request));

  if (!input.isActive) {
    const active = await queryOne<{ count: number }>(
      `SELECT COUNT(*)::int AS count FROM reservations
        WHERE table_id = $1 AND status IN ('pending', 'confirmed', 'seated') AND ends_at > NOW()`,
      [id],
    );
    if (active && active.count > 0) {
      throw conflict(`This table still has ${active.count} upcoming booking(s). Move those bookings to another table first.`);
    }
  }

  const row = await queryOne<{ id: number }>(
    `UPDATE restaurant_tables
        SET area_id = $2, table_number = $3, min_capacity = $4, max_capacity = $5, is_active = $6, notes = $7
      WHERE id = $1 RETURNING id`,
    [id, input.areaId, input.tableNumber.toUpperCase(), input.minCapacity, input.maxCapacity, input.isActive, input.notes],
  );
  if (!row) throw notFound("Table");
  return NextResponse.json(row);
});

export const DELETE = authorize("setup.manage", async (_request: Request, ctx: RouteContext<"/api/tables/[id]">) => {
  const id = parseId((await ctx.params).id, "Table");
  const used = await queryOne<{ count: number }>("SELECT COUNT(*)::int AS count FROM reservations WHERE table_id = $1", [id]);
  if (used && used.count > 0) {
    throw conflict("This table has past bookings, so it can't be deleted. Untick \"Table is in use\" to hide it instead.");
  }
  const row = await queryOne<{ id: number }>("DELETE FROM restaurant_tables WHERE id = $1 RETURNING id", [id]);
  if (!row) throw notFound("Table");
  return new Response(null, { status: 204 });
});
