"use client";

import { useApi } from "@/hooks/use-api";
import type { Permission } from "@/lib/permissions";
import type { CurrentUser } from "@/lib/types";

/** The signed-in user (or null when signed out) plus a `can()` helper for showing/hiding UI. */
export function useCurrentUser() {
  const { data, error, isLoading } = useApi<CurrentUser>("/api/auth/me");
  const user = error ? null : (data ?? null);
  return {
    user,
    isLoading,
    can: (permission: Permission) => !!user?.permissions.includes(permission),
  };
}
