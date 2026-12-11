import { z } from "zod";
import { conflict, handle, parseOrThrow, readJson } from "@/lib/api";
import { hashPassword } from "@/lib/auth";
import { queryOne, withTransaction } from "@/lib/db";
import { passwordSchema, phoneSchema } from "@/lib/validation";
import { signedInResponse } from "@/server/session";

const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your name").max(120),
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email, e.g. name@example.com")),
  phone: phoneSchema,
  password: passwordSchema,
});

/** Guest sign-up. Creates (or links) the guest's customer record and signs them in. */
export const POST = handle(async (request: Request) => {
  const input = parseOrThrow(registerSchema, await readJson(request));

  const session = await withTransaction(async (client) => {
    const taken = await queryOne("SELECT 1 FROM users WHERE email = $1", [input.email], client);
    if (taken) throw conflict("An account with this email already exists. Please sign in instead.");

    // Re-use the guest's existing record (same phone) so earlier bookings appear in their account.
    const customer = await queryOne<{ id: number }>(
      `INSERT INTO customers (full_name, phone, email) VALUES ($1, $2, $3)
       ON CONFLICT (phone) DO UPDATE SET full_name = EXCLUDED.full_name, email = EXCLUDED.email
       RETURNING id`,
      [input.fullName, input.phone, input.email],
      client,
    );
    const linked = await queryOne("SELECT 1 FROM users WHERE customer_id = $1", [customer!.id], client);
    if (linked) throw conflict("This phone number already has an account. Please sign in instead.");

    const user = await queryOne<{ id: number }>(
      `INSERT INTO users (full_name, email, password_hash, role, customer_id) VALUES ($1, $2, $3, 'customer', $4) RETURNING id`,
      [input.fullName, input.email, hashPassword(input.password), customer!.id],
      client,
    );
    return { uid: user!.id, name: input.fullName, email: input.email, role: "customer" as const, customerId: customer!.id };
  });
  return signedInResponse(session, 201);
});
