"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { ArrowRight, ConciergeBell, Crown, Loader2, LogIn, Mail, UserRound, UserPlus, type LucideIcon } from "lucide-react";
import { FormField } from "@/components/app/form-field";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { loginSchema } from "@/lib/validation";
import { Notice } from "@/components/app/notice";
import { Button } from "@/components/ui/button";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { IconInput, PasswordInput } from "./password-input";

const DEMO: { label: string; hint: string; email: string; icon: LucideIcon }[] = [
  { label: "Manager", hint: "Everything, incl. setup & staff", email: "manager@tableflow.test", icon: Crown },
  { label: "Front desk", hint: "Today's service & bookings", email: "host@tableflow.test", icon: ConciergeBell },
  { label: "Guest", hint: "Book & see own bookings", email: "guest@tableflow.test", icon: UserRound },
];
const DEMO_PASSWORD = "Welcome@123";

/** Only allow redirects back into our own signed-in areas. */
function safeNext(next: string | null, home: string) {
  return next && (next.startsWith("/manage") || next.startsWith("/account")) ? next : home;
}

export function LoginForm({ showDemo }: { showDemo: boolean }) {
  const next = useSearchParams().get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const v = useFormValidation(loginSchema, { email, password });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  async function signIn(creds: { email: string; password: string }, who = "form") {
    if (who === "form" && !v.validateAll()) return;
    setBusy(who);
    setMessage(null);
    try {
      const { home } = await apiFetch<{ home: string }>("/api/auth/login", { method: "POST", body: creds });
      // Full page load so every screen starts fresh with the new session cookie.
      window.location.assign(safeNext(next, home));
    } catch (err) {
      if (err instanceof ApiClientError) v.setServerErrors(err.fieldErrors);
      setMessage(errorMessage(err));
      setBusy(null);
    }
  }

  return (
    <>
      <h1 className="text-3xl font-bold text-primary-emphasis">Sign in</h1>
      <p className="mt-1 text-muted-foreground">One sign-in for guests and staff. We’ll take you to the right place.</p>
      {next && <Notice tone="info" className="mt-4">Please sign in to open that page.</Notice>}

      <FormValidation value={v}>
      <form onSubmit={(e) => { e.preventDefault(); signIn({ email, password }); }} noValidate className="mt-6 grid gap-4">
        {message && <Notice tone="warning">{message}</Notice>}
        <FormField id="login-email" label="Email" required field="email">
          {(p) => <IconInput {...p} icon={Mail} type="email" autoComplete="username" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </FormField>
        <FormField id="login-password" label="Password" required field="password">
          {(p) => <PasswordInput {...p} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
        </FormField>
        <Button type="submit" size="lg" disabled={!!busy} className="mt-1">
          {busy === "form" ? <Loader2 className="animate-spin" aria-hidden="true" /> : <LogIn aria-hidden="true" />}
          {busy === "form" ? "Signing in…" : "Sign in"}
        </Button>
      </form>
      </FormValidation>

      <div className="my-6 flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> New here? <span className="h-px flex-1 bg-border" />
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button asChild variant="outline" size="lg"><Link href="/register"><UserPlus aria-hidden="true" /> Create account</Link></Button>
        <Button asChild variant="ghost" size="lg"><Link href="/">Book without account <ArrowRight aria-hidden="true" /></Link></Button>
      </div>

      {showDemo && (
        <section aria-labelledby="demo-title" className="mt-8 rounded-2xl border border-gold/30 bg-gold-soft/60 p-4">
          <h2 id="demo-title" className="font-sans text-sm font-semibold text-accent-foreground">Try a demo account (one click)</h2>
          <div className="mt-3 grid gap-2">
            {DEMO.map(({ label, hint, email: demoEmail, icon: Icon }) => (
              <button
                key={label}
                type="button"
                disabled={!!busy}
                onClick={() => signIn({ email: demoEmail, password: DEMO_PASSWORD }, label)}
                className="flex min-h-12 items-center gap-3 rounded-xl border bg-card px-3 text-left shadow-xs hover:border-primary/50 hover:shadow-sm disabled:opacity-60"
              >
                <span className="rounded-lg bg-primary-subtle p-2 text-primary"><Icon className="size-4" aria-hidden="true" /></span>
                <span className="flex-1">
                  <span className="block text-sm font-semibold">Sign in as {label}</span>
                  <span className="block text-sm text-muted-foreground">{hint}</span>
                </span>
                {busy === label ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />}
              </button>
            ))}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">Password for all demo accounts: {DEMO_PASSWORD}</p>
        </section>
      )}
    </>
  );
}
