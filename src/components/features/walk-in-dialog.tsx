"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField, fieldError } from "@/components/app/form-field";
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
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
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
      if (err instanceof ApiClientError) setErrors(err.fieldErrors);
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <CustomerFields idPrefix="walkin" value={customer} onChange={setCustomer} errors={errors} showEmail={false} />
      <FormField id="walkin-party" label="People" required error={fieldError(errors, "partySize")}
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
  );
}
