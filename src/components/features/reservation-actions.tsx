"use client";

import { useState } from "react";
import { CalendarCheck, IndianRupee, LayoutGrid, CheckCircle2, MoreHorizontal, Pencil, UserX, Users, XCircle } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNow } from "@/hooks/use-now";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { durationMinutes } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import type { Reservation } from "@/lib/types";
import { ReservationFormDialog } from "./reservation-form-dialog";
import { SeatDialog } from "./seat-dialog";

type Action = "confirm" | "seat" | "complete" | "cancel" | "no_show" | "mark_paid";

export async function runReservationAction(id: number, action: Action, tableId?: number) {
  return apiFetch<Reservation>(`/api/reservations/${id}/action`, { method: "POST", body: { action, tableId } });
}

/**
 * Primary next-step button plus an overflow menu for a reservation,
 * offering only the actions valid for its current status.
 */
export function ReservationActions({ reservation: r, onChanged }: { reservation: Reservation; onChanged: () => void }) {
  const [seatOpen, setSeatOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"cancel" | "no_show" | null>(null);
  const [busy, setBusy] = useState(false);

  const upcoming = r.status === "pending" || r.status === "confirmed";
  const now = useNow(60_000);
  const started = new Date(r.startsAt).getTime() <= now;

  async function run(action: Action, tableId?: number) {
    setBusy(true);
    try {
      const updated = await runReservationAction(r.id, action, tableId);
      const message = {
        confirm: `Booking for ${r.customerName} is confirmed.`,
        seat: `${r.customerName} is now seated at table ${updated.tableNumber}. Enjoy the meal!`,
        complete: `Thank you! The table is now marked for cleaning.`,
        cancel: `Booking for ${r.customerName} has been cancelled. The table is free again.`,
        no_show: `Marked that ${r.customerName} didn't come. The table is free again.`,
        mark_paid: `Booking amount from ${r.customerName} marked as paid. Deduct it from the final bill.`,
      }[action];
      toast.success(message);
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
      throw err;
    } finally {
      setBusy(false);
    }
  }

  const primary =
    r.status === "pending" ? (
      <Button size="sm" variant="outline" disabled={busy} onClick={() => run("confirm").catch(() => {})}>
        <CalendarCheck aria-hidden="true" /> Confirm
      </Button>
    ) : r.status === "confirmed" ? (
      <Button size="sm" disabled={busy} onClick={() => run("seat").catch(() => {})}>
        <Users aria-hidden="true" /> Seat guests
      </Button>
    ) : r.status === "seated" ? (
      <Button size="sm" variant="outline" disabled={busy} onClick={() => run("complete").catch(() => {})}>
        <CheckCircle2 aria-hidden="true" /> Guests left
      </Button>
    ) : null;

  const canMarkPaid = r.bookingFee > 0 && (r.paymentStatus === "due" || r.paymentStatus === "submitted") && r.status !== "cancelled" && r.status !== "no_show";
  // Keep the row simple: a button only when a UPI payment needs checking or the guests are already seated;
  // otherwise "Payment received" sits in the ⋯ menu.
  const showPaidButton = canMarkPaid && (r.paymentStatus === "submitted" || !upcoming);

  return (
    <div className="flex items-center justify-end gap-1.5">
      {showPaidButton && (
        <Button size="sm" variant="outline" disabled={busy} onClick={() => run("mark_paid").catch(() => {})}
          title={r.paymentRef ? `Check UPI reference ${r.paymentRef} in your bank app first` : "Use when the guest has paid"}>
          <IndianRupee aria-hidden="true" /> Payment received
        </Button>
      )}
      {primary}
      {upcoming && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="ghost" aria-label={`More options for ${r.customerName}`}>
              <MoreHorizontal aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {r.status === "pending" && (
              <DropdownMenuItem onSelect={() => run("seat").catch(() => {})}>
                <Users aria-hidden="true" /> Seat guests now
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setSeatOpen(true)}>
              <LayoutGrid aria-hidden="true" /> Seat at a table I choose
            </DropdownMenuItem>
            {canMarkPaid && !showPaidButton && (
              <DropdownMenuItem onSelect={() => run("mark_paid").catch(() => {})}>
                <IndianRupee aria-hidden="true" /> Payment received ({formatMoney(r.bookingFee)})
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setEditOpen(true)}>
              <Pencil aria-hidden="true" /> Change details
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {started && (
              <DropdownMenuItem onSelect={() => setConfirmAction("no_show")}>
                <UserX aria-hidden="true" /> Guest didn’t come
              </DropdownMenuItem>
            )}
            <DropdownMenuItem variant="destructive" onSelect={() => setConfirmAction("cancel")}>
              <XCircle aria-hidden="true" /> Cancel booking
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}

      <SeatDialog
        open={seatOpen}
        onOpenChange={setSeatOpen}
        title={`Seat ${r.customerName}`}
        description={`Group of ${r.partySize}. Choose one of the tables that are free right now.`}
        partySize={r.partySize}
        durationMinutes={durationMinutes(r.startsAt, r.endsAt)}
        initialTableId={r.tableId}
        excludeReservationId={r.id}
        onSeat={(tableId) => run("seat", tableId)}
      />
      <ReservationFormDialog open={editOpen} onOpenChange={setEditOpen} reservation={r} onSaved={onChanged} />
      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(o) => !o && setConfirmAction(null)}
        title={confirmAction === "cancel" ? "Cancel this booking?" : "Guest didn't come?"}
        description={
          confirmAction === "cancel"
            ? `The booking for ${r.customerName} (${r.partySize} people) will be cancelled and the table becomes free.`
            : `We will note that ${r.customerName} didn't come, and the table becomes free.`
        }
        confirmLabel={confirmAction === "cancel" ? "Yes, cancel booking" : "Yes, didn't come"}
        onConfirm={() => run(confirmAction!).catch(() => {})}
      />
    </div>
  );
}
