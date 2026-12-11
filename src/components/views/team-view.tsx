"use client";

import { useState } from "react";
import { ConciergeBell, Crown, KeyRound, Loader2, Mail, Plus, Power, ShieldCheck, UserRound } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { FormField } from "@/components/app/form-field";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { passwordSchema, staffCreateSchema } from "@/lib/validation";
import { Notice } from "@/components/app/notice";
import { PageHeader } from "@/components/app/page-header";
import { ErrorState, ListSkeleton } from "@/components/app/states";
import { ToneBadge } from "@/components/app/status-badge";
import { initials } from "@/lib/format";
import { IconInput, PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { formatDateTime } from "@/lib/datetime";
import type { StaffUser } from "@/lib/types";

const newPasswordSchema = z.object({ password: passwordSchema });

const ROLE_INFO = {
  manager: { label: "Manager", icon: Crown, text: "Everything: service, bookings, guests, tables & areas, staff accounts." },
  host: { label: "Front desk", icon: ConciergeBell, text: "Today's service, all bookings and guest details. No setup, no deleting." },
} as const;

export function TeamView() {
  const { data, error, isLoading, reload } = useApi<StaffUser[]>("/api/users");
  const { user: me } = useCurrentUser();
  const [adding, setAdding] = useState(false);
  const [resetFor, setResetFor] = useState<StaffUser | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  async function update(u: StaffUser, body: object, success: string) {
    setBusyId(u.id);
    try {
      await apiFetch(`/api/users/${u.id}`, { method: "PATCH", body });
      toast.success(success);
      reload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      <PageHeader
        title="Staff accounts"
        description="Who can sign in to manage the restaurant, and what each person is allowed to do."
        actions={<Button onClick={() => setAdding(true)}><Plus aria-hidden="true" /> Add staff member</Button>}
      />

      <div className="mb-5 grid gap-3 md:grid-cols-2">
        {Object.values(ROLE_INFO).map(({ label, icon: Icon, text }) => (
          <div key={label} className="flex items-start gap-3 rounded-xl border bg-card p-4 shadow-sm">
            <span className="rounded-lg bg-gold-soft p-2 text-gold"><Icon className="size-5" aria-hidden="true" /></span>
            <div><p className="font-semibold">{label}</p><p className="text-sm text-muted-foreground">{text}</p></div>
          </div>
        ))}
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}
      {isLoading && <ListSkeleton rows={3} />}
      {data && (
        <ul className="grid gap-3">
          {data.map((u) => {
            const isMe = me?.email === u.email;
            const RoleIcon = ROLE_INFO[u.role].icon;
            return (
              <li key={u.id} className="flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm md:flex-row md:items-center">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary-subtle font-semibold text-primary-emphasis" aria-hidden="true">
                  {initials(u.fullName)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold">
                    {u.fullName} {isMe && <ToneBadge tone="primary" icon={UserRound}>You</ToneBadge>}
                    {!u.isActive && <ToneBadge tone="neutral" icon={Power}>Switched off</ToneBadge>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {u.email} · {u.lastLoginAt ? `last signed in ${formatDateTime(u.lastLoginAt)}` : "never signed in"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Select value={u.role} disabled={isMe || busyId === u.id}
                    onValueChange={(role) => update(u, { role }, `${u.fullName} is now ${ROLE_INFO[role as "manager" | "host"].label}.`)}>
                    <SelectTrigger className="w-44" aria-label={`Role for ${u.fullName}`}>
                      <RoleIcon className="size-4" aria-hidden="true" /><SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="manager">Manager</SelectItem>
                      <SelectItem value="host">Front desk</SelectItem>
                    </SelectContent>
                  </Select>
                  <Button variant="outline" size="sm" disabled={busyId === u.id} onClick={() => setResetFor(u)}>
                    <KeyRound aria-hidden="true" /> New password
                  </Button>
                  {!isMe && (
                    <Button variant={u.isActive ? "ghost" : "outline"} size="sm" disabled={busyId === u.id}
                      onClick={() => update(u, { isActive: !u.isActive }, u.isActive ? `${u.fullName} can no longer sign in.` : `${u.fullName} can sign in again.`)}>
                      <Power aria-hidden="true" /> {u.isActive ? "Switch off" : "Switch on"}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <AddStaffDialog open={adding} onOpenChange={setAdding} onSaved={reload} />
      <PasswordDialog user={resetFor} onClose={() => setResetFor(null)} />
    </>
  );
}

function AddStaffDialog({ open, onOpenChange, onSaved }: { open: boolean; onOpenChange: (o: boolean) => void; onSaved: () => void }) {
  const [form, setForm] = useState({ fullName: "", email: "", role: "host", password: "" });
  const [busy, setBusy] = useState(false);
  const v = useFormValidation(staffCreateSchema, form);
  return (
    <Dialog open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) { setForm({ fullName: "", email: "", role: "host", password: "" }); v.reset(); } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add staff member</DialogTitle>
          <DialogDescription>They sign in with this email and password. Share the password with them in person.</DialogDescription>
        </DialogHeader>
        <FormValidation value={v}>
        <form noValidate className="grid gap-4" onSubmit={async (e) => {
          e.preventDefault();
          if (!v.validateAll()) return;
          setBusy(true);
          try {
            await apiFetch("/api/users", { method: "POST", body: form });
            toast.success(`${form.fullName} can now sign in.`);
            onSaved(); onOpenChange(false);
          } catch (err) {
            if (err instanceof ApiClientError) v.setServerErrors(err.fieldErrors);
            toast.error(errorMessage(err));
          } finally { setBusy(false); }
        }}>
          <FormField id="st-name" label="Full name" required field="fullName">
            {(p) => <IconInput {...p} icon={UserRound} value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />}
          </FormField>
          <FormField id="st-email" label="Email" required field="email">
            {(p) => <IconInput {...p} icon={Mail} type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
          </FormField>
          <FormField id="st-role" label="Role" required>
            {(p) => (
              <Select value={form.role} onValueChange={(role) => setForm({ ...form, role })}>
                <SelectTrigger {...p} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="host">Front desk: service and bookings</SelectItem>
                  <SelectItem value="manager">Manager: full access</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField id="st-pass" label="Password" required field="password" hint="At least 8 characters, with a letter and a number">
            {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />}
          </FormField>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy && <Loader2 className="animate-spin" aria-hidden="true" />}Add staff member</Button>
          </DialogFooter>
        </form>
        </FormValidation>
      </DialogContent>
    </Dialog>
  );
}

function PasswordDialog({ user, onClose }: { user: StaffUser | null; onClose: () => void }) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const v = useFormValidation(newPasswordSchema, { password });
  return (
    <Dialog open={user !== null} onOpenChange={(o) => { if (!o) { onClose(); setPassword(""); v.reset(); } }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>New password for {user?.fullName}</DialogTitle>
          <DialogDescription>Their old password stops working straight away.</DialogDescription>
        </DialogHeader>
        <FormValidation value={v}>
        <form noValidate className="grid gap-4" onSubmit={async (e) => {
          e.preventDefault();
          if (!v.validateAll()) return;
          setBusy(true);
          try {
            await apiFetch(`/api/users/${user!.id}`, { method: "PATCH", body: { password } });
            toast.success("Password changed.");
            onClose(); setPassword("");
          } catch (err) {
            if (err instanceof ApiClientError) v.setServerErrors(err.fieldErrors);
            toast.error(errorMessage(err));
          } finally { setBusy(false); }
        }}>
          <FormField id="pw-new" label="New password" required field="password" hint="At least 8 characters, with a letter and a number">
            {(p) => <PasswordInput {...p} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
          </FormField>
          <Notice tone="tip">Share the new password in person, not by message.</Notice>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={busy}>Cancel</Button>
            <Button type="submit" disabled={busy}>{busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ShieldCheck aria-hidden="true" />}Save password</Button>
          </DialogFooter>
        </form>
        </FormValidation>
      </DialogContent>
    </Dialog>
  );
}
