import { NextResponse } from "next/server";
import { conflict, authorize, notFound, parseId, parseOrThrow, readJson } from "@/lib/api";
import { queryOne } from "@/lib/db";
import { areaInputSchema } from "@/lib/validation";

export const PUT = authorize("setup.manage", async (request: Request, ctx: RouteContext<"/api/areas/[id]">) => {
  const id = parseId((await ctx.params).id, "Area");
  const input = parseOrThrow(areaInputSchema, await readJson(request));
  const row = await queryOne<{ id: number }>(
    `UPDATE dining_areas SET name = $2, description = $3, sort_order = $4, is_active = $5, booking_fee = $6, image_path = $7
      WHERE id = $1 RETURNING id`,
    [id, input.name, input.description, input.sortOrder, input.isActive, input.bookingFee, input.imagePath],
  );
  if (!row) throw notFound("Area");
  return NextResponse.json(row);
});

export const DELETE = authorize("setup.manage", async (_request: Request, ctx: RouteContext<"/api/areas/[id]">) => {
  const id = parseId((await ctx.params).id, "Area");
  const used = await queryOne<{ count: number }>(
    "SELECT COUNT(*)::int AS count FROM restaurant_tables WHERE area_id = $1",
    [id],
  );
  if (used && used.count > 0) {
    throw conflict(`This area still has ${used.count} table(s). Move or delete those tables first, or untick \"Area is open\" to hide it.`);
  }
  const row = await queryOne<{ id: number }>("DELETE FROM dining_areas WHERE id = $1 RETURNING id", [id]);
  if (!row) throw notFound("Area");
  return new Response(null, { status: 204 });
});
