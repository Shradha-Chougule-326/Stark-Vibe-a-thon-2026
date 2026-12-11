"use client";

import Link from "next/link";
import { useState } from "react";
import { Loader2, Mail, Phone, UserPlus, UserRound } from "lucide-react";
import { FormField } from "@/components/app/form-field";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { registerSchema } from "@/lib/validation";
import { Notice } from "@/components/app/notice";
import { Button } from "@/components/ui/button";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { IconInput, PasswordInput } from "./password-input";

/** Guest sign-up: name, email, phone, password. Signs the guest in straight away. */
export function RegisterForm() {
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "" });
  const v = useFormValidation(registerSchema, form);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.validateAll()) return;
    setBusy(true);
    setMessage(null);
    try {
      await apiFetch("/api/auth/register", { method: "POST", body: form });
      // Full page load so the new session cookie is used everywhere.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/account?welcome=1");
    } catch (err) {
      if (err instanceof ApiClientError) v.setServerErrors(err.fieldErrors);
      setMessage(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-bold text-primary-emphasis">Create your guest account</h1>
      <p className="mt-1 text-muted-foreground">Book faster next time and see all your bookings in one place.</p>
      <FormValidation value={v}>
      <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
        {message && <Notice tone="warning">{message}</Notice>}
        <FormField id="reg-name" label="Full name" required field="fullName">
          {(p) => <IconInput {...p} icon={UserRound} autoComplete="name" value={form.fullName} onChange={set("fullName")} />}
        </FormField>
        <FormField id="reg-email" label="Email" required field="email">
          {(p) => <IconInput {...p} icon={Mail} type="email" autoComplete="email" value={form.email} onChange={set("email")} />}
        </FormField>
        <FormField id="reg-phone" label="Phone number" required field="phone" hint="Bookings you made before with this number will show in your account">
          {(p) => <IconInput {...p} icon={Phone} type="tel" autoComplete="tel" placeholder="+91 98200 11001" value={form.phone} onChange={set("phone")} />}
        </FormField>
        <FormField id="reg-password" label="Password" required field="password" hint="At least 8 characters, with a letter and a number">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.password} onChange={set("password")} />}
        </FormField>
        <Button type="submit" size="lg" disabled={busy} className="mt-1">
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <UserPlus aria-hidden="true" />}
          {busy ? "Creating your account…" : "Create account"}
        </Button>
      </form>
      </FormValidation>
      <p className="mt-6 text-center text-muted-foreground">
        Already have an account? <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </>
  );
}
