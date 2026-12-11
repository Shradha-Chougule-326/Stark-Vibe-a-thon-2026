"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/app/form-field";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { waitlistInputSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useApi } from "@/hooks/use-api";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import type { DiningArea } from "@/lib/types";
import { CustomerFields, emptyCustomer } from "./customer-fields";

export function WaitlistFormDialog({
  open,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add to waiting list</DialogTitle>
          <DialogDescription>For guests who walked in and are waiting for a table to free up.</DialogDescription>
        </DialogHeader>
        {open && <WaitlistForm onCancel={() => onOpenChange(false)} onSaved={() => { onSaved(); onOpenChange(false); }} />}
      </DialogContent>
    </Dialog>
  );
}

function WaitlistForm({ onCancel, onSaved }: { onCancel: () => void; onSaved: () => void }) {
  const { data: areas } = useApi<DiningArea[]>("/api/areas");
  const [customer, setCustomer] = useState(emptyCustomer);
  const [partySize, setPartySize] = useState("2");
  const [areaId, setAreaId] = useState("any");
  const [quoted, setQuoted] = useState("15");
  const [notes, setNotes] = useState("");
  const v = useFormValidation(waitlistInputSchema, {
    customer, partySize, preferredAreaId: areaId === "any" ? null : Number(areaId), quotedWaitMinutes: quoted, notes,
  });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.validateAll()) return;
    setBusy(true);
    try {
      await apiFetch("/api/waitlist", {
        method: "POST",
        body: {
          customer,
          partySize: Number(partySize),
          preferredAreaId: areaId === "any" ? null : Number(areaId),
          quotedWaitMinutes: Number(quoted),
          notes,
        },
      });
      toast.success(`${customer.fullName} is on the waiting list.`);
      onSaved();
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
      <CustomerFields idPrefix="wl" value={customer} onChange={setCustomer} showEmail={false} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <FormField id="wl-party" label="People" required field="partySize">
          {(p) => <Input {...p} type="number" inputMode="numeric" min={1} max={50} value={partySize} onChange={(e) => setPartySize(e.target.value)} />}
        </FormField>
        <FormField id="wl-quoted" label="Wait time told (minutes)" field="quotedWaitMinutes">
          {(p) => <Input {...p} type="number" inputMode="numeric" min={0} max={240} step={5} value={quoted} onChange={(e) => setQuoted(e.target.value)} />}
        </FormField>
        <FormField id="wl-area" label="Preferred seating" className="col-span-2 sm:col-span-1">
          {(p) => (
            <Select value={areaId} onValueChange={setAreaId}>
              <SelectTrigger {...p} className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="any">Anywhere</SelectItem>
                {areas?.map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </FormField>
      </div>
      <FormField id="wl-notes" label="Notes (optional)" field="notes" hint="For example: needs a high chair">
        {(p) => <Textarea {...p} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          Add to waiting list
        </Button>
      </DialogFooter>
    </form>
    </FormValidation>
  );
}
