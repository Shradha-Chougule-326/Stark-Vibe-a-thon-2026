"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/app/form-field";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { reservationInputSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import type { RestaurantTable } from "@/lib/types";
import { CustomerFields, emptyCustomer } from "./customer-fields";

/** Seat a walk-in party directly at a free table (creates a seated walk-in reservation). */
export function WalkInDialog({
  table,
  onOpenChange,
  onSeated,
}: {
  table: RestaurantTable | null;
  onOpenChange: (open: boolean) => void;
  onSeated: () => void;
}) {
  return (
    <Dialog open={table !== null} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Seat guests at table {table?.tableNumber}</DialogTitle>
          <DialogDescription>
            {table?.areaName} · this table has {table?.maxCapacity} seats. Enter the guest’s name and phone.
          </DialogDescription>
        </DialogHeader>
        {table && <WalkInForm table={table} onCancel={() => onOpenChange(false)} onSeated={() => { onSeated(); onOpenChange(false); }} />}
      </DialogContent>
    </Dialog>
  );
}

function WalkInForm({ table, onCancel, onSeated }: { table: RestaurantTable; onCancel: () => void; onSeated: () => void }) {
  const [customer, setCustomer] = useState(emptyCustomer);
  const [partySize, setPartySize] = useState(String(Math.min(2, table.maxCapacity)));
  // startsAt is set when sending; a fixed valid value keeps the rest of the schema checkable.
  const v = useFormValidation(reservationInputSchema, {
    customer, partySize, startsAt: "2000-01-01T00:00:00Z", tableId: table.id, source: "walk_in", seatNow: true,
  });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.validateAll()) return;
    setBusy(true);
    try {
      await apiFetch("/api/reservations", {
        method: "POST",
        body: {
          customer,
          partySize: Number(partySize),
          startsAt: new Date().toISOString(),
          durationMinutes: 90,
          tableId: table.id,
          source: "walk_in",
          status: "confirmed",
          seatNow: true,
        },
      });
      toast.success(`${customer.fullName} is now seated at table ${table.tableNumber}. Enjoy the meal!`);
      onSeated();
    } catch (err) {
      if (err instanceof ApiClientError) v.setServerErrors(err.fieldErrors);
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <FormValidation value={v}>
    <form onSubmit={submit} noValidate className="grid gap-4">
      <CustomerFields idPrefix="walkin" value={customer} onChange={setCustomer} showEmail={false} />
      <FormField id="walkin-party" label="People" required field="partySize"
        hint={`Up to ${table.maxCapacity} people`}>
        {(p) => (
          <Input {...p} type="number" inputMode="numeric" min={1} max={table.maxCapacity} value={partySize}
            onChange={(e) => setPartySize(e.target.value)} className="w-28" />
        )}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Seat guests
        </Button>
      </DialogFooter>
    </form>
    </FormValidation>
  );
}
