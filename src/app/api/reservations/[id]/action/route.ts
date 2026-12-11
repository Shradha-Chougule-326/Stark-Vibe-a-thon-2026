import { NextResponse } from "next/server";
import { authorize, parseId, parseOrThrow, readJson } from "@/lib/api";
import { withTransaction } from "@/lib/db";
import { reservationActionSchema } from "@/lib/validation";
import { applyReservationAction, getReservation } from "@/server/services";

/** Status transitions: confirm, seat, complete, cancel, no_show. */
export const POST = authorize("bookings.manage", async (request: Request, ctx: RouteContext<"/api/reservations/[id]/action">) => {
  const id = parseId((await ctx.params).id, "Reservation");
  const body = parseOrThrow(reservationActionSchema, await readJson(request));
  const result = await withTransaction(async (client) => {
    await applyReservationAction(client, id, body.action, body.action === "seat" ? body.tableId : undefined);
    return getReservation(id, client);
  });
  return NextResponse.json(result);
});
