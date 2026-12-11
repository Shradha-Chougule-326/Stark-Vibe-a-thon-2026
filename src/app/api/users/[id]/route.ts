import { NextResponse } from "next/server";
import { z } from "zod";
import { authorize, conflict, notFound, parseId, parseOrThrow, readJson } from "@/lib/api";
import { hashPassword, sessionFromRequest } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { passwordSchema } from "@/lib/validation";

const updateSchema = z.object({
  role: z.enum(["manager", "host"]).optional(),
  isActive: z.boolean().optional(),
  password: passwordSchema.optional(),
});

/** Change a staff member's role, switch the account on/off, or set a new password. */
export const PATCH = authorize("users.manage", async (request: Request, ctx: RouteContext<"/api/users/[id]">) => {
  const id = parseId((await ctx.params).id, "Account");
  const input = parseOrThrow(updateSchema, await readJson(request));
  const me = sessionFromRequest(request)!;

  // Guard rails: you can't lock yourself out, and there must always be one active manager.
  if (id === me.uid && (input.isActive === false || input.role === "host")) {
    throw conflict("You can't switch off or downgrade your own account. Ask another manager.");
  }
  if (input.isActive === false || input.role === "host") {
    const others = await queryOne<{ count: number }>(
      "SELECT COUNT(*)::int AS count FROM users WHERE role = 'manager' AND is_active AND id <> $1",
      [id],
    );
    const target = await queryOne<{ role: string }>("SELECT role FROM users WHERE id = $1", [id]);
    if (target?.role === "manager" && others!.count === 0) {
      throw conflict("There must always be at least one active manager.");
    }
  }

  const row = await queryOne<{ id: number }>(
    `UPDATE users
        SET role = COALESCE($2, role),
            is_active = COALESCE($3, is_active),
            password_hash = COALESCE($4, password_hash)
      WHERE id = $1 AND role IN ('manager', 'host')
      RETURNING id`,
    [id, input.role ?? null, input.isActive ?? null, input.password ? hashPassword(input.password) : null],
  );
  if (!row) throw notFound("Account");
  return NextResponse.json(row);
});
