import { z } from "zod";
import { handle, HttpError, parseOrThrow, readJson } from "@/lib/api";
import { verifyPassword } from "@/lib/auth";
import { query, queryOne } from "@/lib/db";
import type { Role } from "@/lib/permissions";
import { signedInResponse } from "@/server/session";

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter your email address")),
  password: z.string().min(1, "Please enter your password"),
});

/** Sign in for every role. The response tells the browser where that role's home page is. */
export const POST = handle(async (request: Request) => {
  const { email, password } = parseOrThrow(loginSchema, await readJson(request));
  const user = await queryOne<{ id: number; full_name: string; role: Role; password_hash: string; is_active: boolean; customer_id: number | null }>(
    "SELECT id, full_name, role, password_hash, is_active, customer_id FROM users WHERE email = $1",
    [email],
  );
  // One message for unknown email and wrong password, so nobody can find out which accounts exist.
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw new HttpError(401, "Email or password is not correct. Please try again.");
  }
  if (!user.is_active) {
    throw new HttpError(403, "This account has been switched off. Please contact the manager.");
  }
  await query("UPDATE users SET last_login_at = NOW() WHERE id = $1", [user.id]);
  return signedInResponse({ uid: user.id, name: user.full_name, email, role: user.role, customerId: user.customer_id });
});
