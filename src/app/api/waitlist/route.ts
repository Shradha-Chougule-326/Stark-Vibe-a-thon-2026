import { connection, NextResponse } from "next/server";
import { conflict, authorize, parseOrThrow, readJson } from "@/lib/api";
import { query, queryOne, withTransaction } from "@/lib/db";
import type { WaitlistEntry } from "@/lib/types";
import { waitlistInputSchema } from "@/lib/validation";
import { upsertCustomer } from "@/server/services";
import { WAITLIST_SELECT } from "@/server/sql";

/** Parties still waiting (waiting or notified), longest wait first. */
export const GET = authorize("service.run", async () => {
  await connection();
  const rows = await query<WaitlistEntry>(
    `${WAITLIST_SELECT} WHERE w.status IN ('waiting', 'notified') ORDER BY w.created_at`,
  );
  return NextResponse.json(rows);
});

export const POST = authorize("service.run", async (request: Request) => {
  const input = parseOrThrow(waitlistInputSchema, await readJson(request));
  const created = await withTransaction(async (client) => {
    const customerId = await upsertCustomer(client, input.customer);
    const active = await queryOne<{ id: number }>(
      "SELECT id FROM waitlist_entries WHERE customer_id = $1 AND status IN ('waiting', 'notified')",
      [customerId],
      client,
    );
    if (active) {
      throw conflict("This guest is already on the waiting list.");
    }
    return queryOne<{ id: number }>(
      `INSERT INTO waitlist_entries (customer_id, party_size, preferred_area_id, quoted_wait_minutes, notes)
       VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [customerId, input.partySize, input.preferredAreaId ?? null, input.quotedWaitMinutes, input.notes],
      client,
    );
  });
  return NextResponse.json(created, { status: 201 });
});
