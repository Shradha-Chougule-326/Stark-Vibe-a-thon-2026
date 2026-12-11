import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize, conflict, parseOrThrow, readJson } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import type { StaffUser } from "@/lib/types";
import { passwordSchema } from "@/lib/validation";

const createSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter the name").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email, e.g. name@example.com")),
  role: z.enum(["manager", "host"]),
  password: passwordSchema,
});

/** Staff accounts (guests are managed on the Guests page). */
export const GET = authorize("users.manage", async () => {
  const rows = await query<StaffUser>(
    `SELECT id, full_name AS "fullName", email, role, is_active AS "isActive", last_login_at AS "lastLoginAt"
       FROM users WHERE role IN ('manager', 'host') ORDER BY is_active DESC, role, full_name`,
  );
  return NextResponse.json(rows);
});

export const POST = authorize("users.manage", async (request: Request) => {
  const input = parseOrThrow(createSchema, await readJson(request));
  const exists = await queryOne("SELECT 1 FROM users WHERE email = $1", [input.email]);
  if (exists) throw conflict("An account with this email already exists.");
  const row = await queryOne<{ id: number }>(
    "INSERT INTO users (full_name, email, password_hash, role) VALUES ($1, $2, $3, $4) RETURNING id",
    [input.fullName, input.email, hashPassword(input.password), input.role],
  );
  return NextResponse.json(row, { status: 201 });
});
