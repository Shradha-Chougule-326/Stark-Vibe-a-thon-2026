"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { TablePicker } from "./table-picker";

/** Pick a table that is free right now and seat a party there. */
export function SeatDialog({
  open,
  onOpenChange,
  title,
  description,
  partySize,
  durationMinutes = 90,
  initialTableId = null,
  preferredAreaId,
  excludeReservationId,
  onSeat,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  partySize: number;
  durationMinutes?: number;
  initialTableId?: number | null;
  preferredAreaId?: number | null;
  excludeReservationId?: number;
  onSeat: (tableId: number) => Promise<void>;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        {open && (
          <SeatForm
            partySize={partySize}
            durationMinutes={durationMinutes}
            initialTableId={initialTableId}
            preferredAreaId={preferredAreaId}
            excludeReservationId={excludeReservationId}
            onCancel={() => onOpenChange(false)}
            onSeat={async (id) => {
              await onSeat(id);
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function SeatForm({
  partySize,
  durationMinutes,
  initialTableId,
  preferredAreaId,
  excludeReservationId,
  onCancel,
  onSeat,
}: {
  partySize: number;
  durationMinutes: number;
  initialTableId: number | null;
  preferredAreaId?: number | null;
  excludeReservationId?: number;
  onCancel: () => void;
  onSeat: (tableId: number) => Promise<void>;
}) {
  const [tableId, setTableId] = useState<number | null>(initialTableId);
  const [busy, setBusy] = useState(false);
  // Captured once so the availability query doesn't change on every render.
  const [now] = useState(() => new Date().toISOString());

  return (
    <form
      className="grid gap-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!tableId) return;
        setBusy(true);
        try {
          await onSeat(tableId);
        } catch {
          // the caller shows the error toast; keep the dialog open to pick another table
        } finally {
          setBusy(false);
        }
      }}
    >
      <TablePicker
        name="seat-table"
        partySize={partySize}
        startsAt={now}
        durationMinutes={durationMinutes}
        seatNow
        preferredAreaId={preferredAreaId}
        excludeReservationId={excludeReservationId}
        value={tableId}
        onChange={setTableId}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" disabled={!tableId || busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Seat guests
        </Button>
      </DialogFooter>
    </form>
  );
}
