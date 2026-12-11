"use client";

import { useState } from "react";
import { UserCheck } from "lucide-react";
import { FormField, fieldError } from "@/components/app/form-field";
import { Input } from "@/components/ui/input";
import { apiFetch } from "@/lib/api-client";
import type { Customer } from "@/lib/types";

export interface CustomerDraft {
  fullName: string;
  phone: string;
  email: string;
}

export const emptyCustomer: CustomerDraft = { fullName: "", phone: "", email: "" };

/**
 * Guest name / phone / email. When a known phone number is entered the guest is recognised
 * and their details are filled in (the API also matches guests by phone).
 */
export function CustomerFields({
  value,
  onChange,
  errors,
  idPrefix,
  showEmail = true,
}: {
  value: CustomerDraft;
  onChange: (next: CustomerDraft) => void;
  errors: Record<string, string[] | undefined>;
  idPrefix: string;
  showEmail?: boolean;
}) {
  const [match, setMatch] = useState<Customer | null>(null);

  async function lookUp() {
    const phone = value.phone.replace(/[\s-]/g, "");
    if (phone.length < 7) return setMatch(null);
    try {
      const results = await apiFetch<Customer[]>(`/api/customers?q=${encodeURIComponent(phone)}`);
      const found = results.find((c) => c.phone === phone) ?? null;
      setMatch(found);
      if (found) {
        onChange({
          phone: value.phone,
          fullName: value.fullName || found.fullName,
          email: value.email || found.email || "",
        });
      }
    } catch {
      setMatch(null); // lookup is a convenience; ignore failures
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField id={`${idPrefix}-phone`} label="Phone" required error={fieldError(errors, "customer.phone")}
        hint="If the guest has visited before, we fill in their details for you">
        {(p) => (
          <Input
            {...p}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+91 98200 11001"
            value={value.phone}
            onChange={(e) => onChange({ ...value, phone: e.target.value })}
            onBlur={lookUp}
          />
        )}
      </FormField>
      <FormField id={`${idPrefix}-name`} label="Guest name" required error={fieldError(errors, "customer.fullName")}>
        {(p) => (
          <Input
            {...p}
            autoComplete="name"
            value={value.fullName}
            onChange={(e) => onChange({ ...value, fullName: e.target.value })}
          />
        )}
      </FormField>
      {match && (
        <p className="flex items-start gap-2 rounded-md bg-success-subtle px-3 py-2 text-sm text-success-emphasis sm:col-span-2" role="status">
          <UserCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            Welcome back, {match.fullName}! {match.totalVisits > 0 ? `Visited ${match.totalVisits} time${match.totalVisits === 1 ? "" : "s"} before` : "Has booked with us before"}
            {match.noShows > 0 && ` (missed ${match.noShows} booking${match.noShows === 1 ? "" : "s"})`}
            {match.notes && <>. Note: {match.notes}</>}
          </span>
        </p>
      )}
      {showEmail && (
        <FormField id={`${idPrefix}-email`} label="Email" error={fieldError(errors, "customer.email")} className="sm:col-span-2">
          {(p) => (
            <Input
              {...p}
              type="email"
              autoComplete="email"
              value={value.email}
              onChange={(e) => onChange({ ...value, email: e.target.value })}
            />
          )}
        </FormField>
      )}
    </div>
  );
}
