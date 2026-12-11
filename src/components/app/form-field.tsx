"use client";

import { CircleAlert } from "lucide-react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useFieldValidation } from "./form-validation";

/** Label + control + inline error/help text, wired with aria-describedby. */
export function FormField({
  id,
  label,
  required,
  error,
  hint,
  className,
  onBlur,
  field,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  className?: string;
  /** Called when focus leaves the field (used for field-level validation). */
  onBlur?: () => void;
  /** Key in the form's schema (e.g. "customer.phone"). Inside <FormValidation>, the field validates itself. */
  field?: string;
  children: (props: { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string }) => React.ReactNode;
}) {
  const validation = useFieldValidation();
  if (field && validation) {
    error = validation.error(field) ?? error;
    onBlur ??= validation.touch(field);
  }
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("grid gap-1.5", className)} onBlur={onBlur}>
      <Label htmlFor={id}>
        {label}
        {required && (
          <span className="text-destructive" aria-hidden="true">
            *
          </span>
        )}
      </Label>
      {children({ id, "aria-invalid": error ? true : undefined, "aria-describedby": describedBy })}
      {error ? (
        <p id={`${id}-error`} className="flex items-start gap-1 text-sm text-destructive" role="alert">
          <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

/** Pick the first message for a field from an API fieldErrors map. */
export function fieldError(errors: Record<string, string[] | undefined>, key: string): string | undefined {
  return errors[key]?.[0];
}
