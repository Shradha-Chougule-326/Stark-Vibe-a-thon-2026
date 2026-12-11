"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/app/form-field";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { customerInputSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import type { Customer } from "@/lib/types";

export function CustomerFormDialog({
  open,
  onOpenChange,
  customer,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customer?: Customer | null;
  onSaved: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{customer ? "Edit guest" : "Add guest"}</DialogTitle>
          <DialogDescription>Contact details, plus anything the team should remember about this guest.</DialogDescription>
        </DialogHeader>
        {open && <CustomerForm customer={customer ?? null} onCancel={() => onOpenChange(false)} onSaved={() => { onSaved(); onOpenChange(false); }} />}
      </DialogContent>
    </Dialog>
  );
}

function CustomerForm({ customer, onCancel, onSaved }: { customer: Customer | null; onCancel: () => void; onSaved: () => void }) {
  const [fullName, setFullName] = useState(customer?.fullName ?? "");
  const [phone, setPhone] = useState(customer?.phone ?? "");
  const [email, setEmail] = useState(customer?.email ?? "");
  const [notes, setNotes] = useState(customer?.notes ?? "");
  const v = useFormValidation(customerInputSchema, { fullName, phone, email, notes });
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.validateAll()) return;
    setBusy(true);
    try {
      const body = { fullName, phone, email, notes };
      if (customer) await apiFetch(`/api/customers/${customer.id}`, { method: "PUT", body });
      else await apiFetch("/api/customers", { method: "POST", body });
      toast.success(customer ? "Guest details saved." : "Guest added.");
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
      <FormField id="cust-name" label="Full name" required field="fullName">
        {(p) => <Input {...p} autoComplete="name" value={fullName} onChange={(e) => setFullName(e.target.value)} />}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="cust-phone" label="Phone" required field="phone">
          {(p) => <Input {...p} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}
        </FormField>
        <FormField id="cust-email" label="Email" field="email">
          {(p) => <Input {...p} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </FormField>
      </div>
      <FormField id="cust-notes" label="Notes (optional)" field="notes" hint="For example: allergies, favourite table, needs wheelchair access">
        {(p) => <Textarea {...p} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </FormField>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
        <Button type="submit" disabled={busy}>
          {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
          {customer ? "Save changes" : "Add guest"}
        </Button>
      </DialogFooter>
    </form>
    </FormValidation>
  );
}
