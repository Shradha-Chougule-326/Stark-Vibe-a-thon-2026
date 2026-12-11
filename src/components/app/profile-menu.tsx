"use client";

import Link from "next/link";
import { CalendarDays, ChevronDown, ExternalLink, LayoutDashboard, LogIn, LogOut, Mail, UtensilsCrossed } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/hooks/use-current-user";
import { apiFetch } from "@/lib/api-client";
import { initials } from "@/lib/format";
import { isStaff, ROLE_LABEL } from "@/lib/permissions";
import { cn } from "@/lib/utils";

async function signOut() {
  await apiFetch("/api/auth/logout", { method: "POST" }).catch(() => {});
  // Full reload: signed-in pages bounce to /login, public pages show the signed-out header.
  window.location.reload();
}

/**
 * Right side of a top navbar: profile icon with the signed-in name and role, opening a menu
 * with that role's shortcuts and Sign out. Shows "Sign in" when signed out.
 * `tone="dark"` is for navy navbars, `"light"` for white ones.
 */
export function ProfileMenu({ tone = "light" }: { tone?: "light" | "dark" }) {
  const { user, isLoading } = useCurrentUser();
  const dark = tone === "dark";

  if (isLoading) return <Skeleton className={cn("h-10 w-36 rounded-full", dark && "bg-sidebar-accent")} />;
  if (!user) {
    return (
      <Button asChild size="sm" className="bg-sidebar-primary text-sidebar-primary-foreground hover:bg-sidebar-primary/90">
        <Link href="/login"><LogIn aria-hidden="true" /> Sign in</Link>
      </Button>
    );
  }

  const staff = isStaff(user.role);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Profile menu for ${user.name}`}
          className={cn(
            "flex min-h-11 max-w-60 items-center gap-2.5 rounded-full py-1 pr-3 pl-1 text-left transition-colors",
            dark ? "text-sidebar-foreground hover:bg-sidebar-accent" : "hover:bg-muted",
          )}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground ring-2 ring-sidebar-primary/30">
            {initials(user.name)}
          </span>
          <span className="min-w-0 leading-tight">
            <span className="block truncate text-sm font-semibold">
              <span className="sm:hidden">{user.name.split(" ")[0]}</span>
              <span className="hidden sm:inline">{user.name}</span>
            </span>
            <span className={cn("hidden text-xs sm:block", dark ? "text-sidebar-foreground/70" : "text-muted-foreground")}>
              {ROLE_LABEL[user.role]}
            </span>
          </span>
          <ChevronDown className={cn("size-4 shrink-0", dark ? "text-sidebar-foreground/70" : "text-muted-foreground")} aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex items-center gap-3 py-2">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary-subtle font-bold text-primary-emphasis" aria-hidden="true">
            {initials(user.name)}
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{user.name}</span>
            <span className="flex items-center gap-1 truncate text-sm font-normal text-muted-foreground">
              <Mail className="size-3.5 shrink-0" aria-hidden="true" /> {user.email}
            </span>
            <span className="mt-1 inline-block rounded-full bg-gold-soft px-2 py-0.5 text-xs font-semibold text-accent-foreground">
              {ROLE_LABEL[user.role]}
            </span>
          </span>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {staff ? (
          <>
            <DropdownMenuItem asChild><Link href="/manage"><LayoutDashboard aria-hidden="true" /> Today’s service</Link></DropdownMenuItem>
            <DropdownMenuItem asChild>
              <a href="/" target="_blank" rel="noreferrer"><ExternalLink aria-hidden="true" /> Open guest booking site</a>
            </DropdownMenuItem>
          </>
        ) : (
          <>
            <DropdownMenuItem asChild><Link href="/account"><CalendarDays aria-hidden="true" /> My bookings</Link></DropdownMenuItem>
            <DropdownMenuItem asChild><Link href="/"><UtensilsCrossed aria-hidden="true" /> Book a table</Link></DropdownMenuItem>
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={signOut}>
          <LogOut aria-hidden="true" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
