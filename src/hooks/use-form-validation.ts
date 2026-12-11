"use client";

import { useCallback, useState } from "react";
import type { ZodType } from "zod";

type Errors = Record<string, string[] | undefined>;

/**
 * Field-level validation with the same Zod schema the API uses.
 * - A field shows its message once the user leaves it (`touch`) or after a submit attempt.
 * - `validateAll()` runs before sending; on failure it focuses the first invalid field.
 * - Server field errors (`setServerErrors`) are shown until the field is edited again.
 */
export function useFormValidation(schema: ZodType, values: unknown) {
  const [touched, setTouched] = useState<Set<string>>(() => new Set());
  const [submitted, setSubmitted] = useState(false);
  const [server, setServer] = useState<Errors>({});
  const [serverValues, setServerValues] = useState<string>("");

  const result = schema.safeParse(values);
  const clientErrors: Errors = {};
  if (!result.success) {
    for (const issue of result.error.issues) {
      const key = issue.path.join(".");
      (clientErrors[key] ??= []).push(issue.message);
    }
  }
  // Server messages are about the values that were sent; drop them once anything changes.
  const serverStillValid = serverValues === JSON.stringify(values);

  const error = (key: string): string | undefined => {
    const shown = submitted || touched.has(key);
    return (shown ? clientErrors[key]?.[0] : undefined) ?? (serverStillValid ? server[key]?.[0] : undefined);
  };

  const touch = useCallback(
    (key: string) => () => setTouched((t) => (t.has(key) ? t : new Set(t).add(key))),
    [],
  );

  function validateAll(): boolean {
    setSubmitted(true);
    if (!result.success) {
      // Let React paint the messages, then move focus to the first field that needs fixing.
      requestAnimationFrame(() => document.querySelector<HTMLElement>('form [aria-invalid="true"]')?.focus());
    }
    return result.success;
  }

  function setServerErrors(errors: Errors) {
    setServer(errors);
    setServerValues(JSON.stringify(values));
  }

  function reset() {
    setTouched(new Set());
    setSubmitted(false);
    setServer({});
  }

  return { error, touch, validateAll, setServerErrors, reset, isValid: result.success };
}
