"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2, Mail, Phone, UserPlus, UserRound } from "lucide-react";
import { FormField, fieldError } from "@/components/app/form-field";
import { Notice } from "@/components/app/notice";
import { Button } from "@/components/ui/button";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { IconInput, PasswordInput } from "./password-input";

/** Guest sign-up: name, email, phone, password. Signs the guest in straight away. */
export function RegisterForm() {
  const router = useRouter();
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string[] | undefined>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setMessage(null);
    try {
      await apiFetch("/api/auth/register", { method: "POST", body: form });
      router.replace("/account?welcome=1");
      router.refresh();
    } catch (err) {
      if (err instanceof ApiClientError) setErrors(err.fieldErrors);
      setMessage(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-bold text-primary-emphasis">Create your guest account</h1>
      <p className="mt-1 text-muted-foreground">Book faster next time and see all your bookings in one place.</p>
      <form onSubmit={submit} noValidate className="mt-6 grid gap-4">
        {message && <Notice tone="warning">{message}</Notice>}
        <FormField id="reg-name" label="Full name" required error={fieldError(errors, "fullName")}>
          {(p) => <IconInput {...p} icon={UserRound} autoComplete="name" value={form.fullName} onChange={set("fullName")} />}
        </FormField>
        <FormField id="reg-email" label="Email" required error={fieldError(errors, "email")}>
          {(p) => <IconInput {...p} icon={Mail} type="email" autoComplete="email" value={form.email} onChange={set("email")} />}
        </FormField>
        <FormField id="reg-phone" label="Phone number" required error={fieldError(errors, "phone")} hint="Bookings you made before with this number will show in your account">
          {(p) => <IconInput {...p} icon={Phone} type="tel" autoComplete="tel" placeholder="+91 98200 11001" value={form.phone} onChange={set("phone")} />}
        </FormField>
        <FormField id="reg-password" label="Password" required error={fieldError(errors, "password")} hint="At least 8 characters, with a letter and a number">
          {(p) => <PasswordInput {...p} autoComplete="new-password" value={form.password} onChange={set("password")} />}
        </FormField>
        <Button type="submit" size="lg" disabled={busy} className="mt-1">
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <UserPlus aria-hidden="true" />}
          {busy ? "Creating your account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-center text-muted-foreground">
        Already have an account? <Link href="/login" className="font-semibold text-primary underline-offset-4 hover:underline">Sign in</Link>
      </p>
    </>
  );
}
