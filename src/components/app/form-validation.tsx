"use client";

import { createContext, useContext } from "react";
import type { useFormValidation } from "@/hooks/use-form-validation";

type Validator = ReturnType<typeof useFormValidation>;
const ValidationContext = createContext<Validator | null>(null);

/** Wrap a form so every <FormField field="…"> inside validates itself when the user leaves it. */
export function FormValidation({ value, children }: { value: Validator; children: React.ReactNode }) {
  return <ValidationContext.Provider value={value}>{children}</ValidationContext.Provider>;
}

export const useFieldValidation = () => useContext(ValidationContext);
