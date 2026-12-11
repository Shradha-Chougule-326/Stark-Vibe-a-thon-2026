import { NextResponse } from "next/server";
import { authorize, parseOrThrow, readJson } from "@/lib/api";
import { query, queryOne } from "@/lib/db";
import type { DiningArea } from "@/lib/types";
import { areaInputSchema } from "@/lib/validation";

const AREA_SELECT = `
  SELECT a.id, a.name, a.description, a.sort_order AS "sortOrder", a.is_active AS "isActive",
         a.booking_fee::float8 AS "bookingFee", a.image_path AS "imagePath",
         COUNT(t.id)::int AS "tableCount"
    FROM dining_areas a
    LEFT JOIN restaurant_tables t ON t.area_id = a.id`;

export const GET = authorize("service.run", async (request: Request) => {
  const includeInactive = new URL(request.url).searchParams.get("includeInactive") === "true";
  const rows = await query<DiningArea>(
    `${AREA_SELECT} ${includeInactive ? "" : "WHERE a.is_active"} GROUP BY a.id ORDER BY a.sort_order, a.name`,
  );
  return NextResponse.json(rows);
});

export const POST = authorize("setup.manage", async (request: Request) => {
  const input = parseOrThrow(areaInputSchema, await readJson(request));
  const row = await queryOne<{ id: number }>(
    "INSERT INTO dining_areas (name, description, sort_order, is_active, booking_fee, image_path) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
    [input.name, input.description, input.sortOrder, input.isActive, input.bookingFee, input.imagePath],
  );
  return NextResponse.json(row, { status: 201 });
});
