import { NextResponse } from "next/server";
import { conflict, authorize, notFound, parseId, parseOrThrow, readJson } from "@/lib/api";
import { queryOne, withTransaction } from "@/lib/db";
import { tableStatusUpdateSchema } from "@/lib/validation";

/** Manual status changes from the floor plan: available <-> cleaning <-> out_of_service. */
export const PATCH = authorize("service.run", async (request: Request, ctx: RouteContext<"/api/tables/[id]/status">) => {
  const id = parseId((await ctx.params).id, "Table");
  const { status } = parseOrThrow(tableStatusUpdateSchema, await readJson(request));

  const row = await withTransaction(async (client) => {
    const table = await queryOne<{ status: string; table_number: string }>(
      "SELECT status, table_number FROM restaurant_tables WHERE id = $1 FOR UPDATE",
      [id],
      client,
    );
    if (!table) throw notFound("Table");
    const seated = await queryOne<{ id: number }>(
      "SELECT id FROM reservations WHERE table_id = $1 AND status = 'seated' LIMIT 1",
      [id],
      client,
    );
    if (seated) {
      throw conflict(`Guests are still seated at table ${table.table_number}. Press "Guests left" first.`);
    }
    return queryOne<{ id: number; status: string }>(
      "UPDATE restaurant_tables SET status = $2 WHERE id = $1 RETURNING id, status",
      [id, status],
      client,
    );
  });
  return NextResponse.json(row);
});
