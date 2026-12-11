import { NextResponse } from "next/server";
import { authorize, parseOrThrow, readJson } from "@/lib/api";
import { query, queryOne } from "@/lib/db";
import type { Customer } from "@/lib/types";
import { customerInputSchema } from "@/lib/validation";
import { CUSTOMER_SELECT } from "@/server/sql";

export const GET = authorize("guests.view", async (request: Request) => {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  const phoneQuery = q.replace(/[\s-]/g, "");
  const rows = await query<Customer>(
    `${CUSTOMER_SELECT}
      WHERE ($1 = '' OR c.full_name ILIKE '%' || $1 || '%' OR c.phone LIKE '%' || $2 || '%' OR c.email ILIKE '%' || $1 || '%')
      GROUP BY c.id
      ORDER BY c.full_name
      LIMIT 200`,
    [q, phoneQuery || q],
  );
  return NextResponse.json(rows);
});

export const POST = authorize("guests.edit", async (request: Request) => {
  const input = parseOrThrow(customerInputSchema, await readJson(request));
  const row = await queryOne<{ id: number }>(
    "INSERT INTO customers (full_name, phone, email, notes) VALUES ($1, $2, $3, $4) RETURNING id",
    [input.fullName, input.phone, input.email, input.notes],
  );
  return NextResponse.json(row, { status: 201 });
});
