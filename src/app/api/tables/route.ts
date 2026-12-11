import { NextResponse } from "next/server";
import { authorize, parseOrThrow, readJson } from "@/lib/api";
import { query, queryOne } from "@/lib/db";
import type { RestaurantTable } from "@/lib/types";
import { tableInputSchema } from "@/lib/validation";
import { TABLE_SELECT } from "@/server/sql";

export const GET = authorize("service.run", async (request: Request) => {
  const includeInactive = new URL(request.url).searchParams.get("includeInactive") === "true";
  const rows = await query<RestaurantTable>(
    `${TABLE_SELECT} ${includeInactive ? "" : "WHERE t.is_active AND a.is_active"}
     ORDER BY a.sort_order, a.name, t.table_number`,
  );
  return NextResponse.json(rows);
});

export const POST = authorize("setup.manage", async (request: Request) => {
  const input = parseOrThrow(tableInputSchema, await readJson(request));
  const row = await queryOne<{ id: number }>(
    `INSERT INTO restaurant_tables (area_id, table_number, min_capacity, max_capacity, is_active, notes)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [input.areaId, input.tableNumber.toUpperCase(), input.minCapacity, input.maxCapacity, input.isActive, input.notes],
  );
  return NextResponse.json(row, { status: 201 });
});
