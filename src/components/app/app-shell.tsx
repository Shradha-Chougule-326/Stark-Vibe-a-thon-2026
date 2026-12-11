"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { useCurrentUser } from "@/hooks/use-current-user";
import { RESTAURANT } from "@/lib/restaurant-config";
import { cn } from "@/lib/utils";
import { Copyright } from "./copyright";
import { DeniedNotice } from "./denied-notice";
import { Logo } from "./logo";
import { NAV_GROUPS } from "./nav-items";
import { ProfileMenu } from "./profile-menu";

// ---- Sidebar open/closed, remembered in localStorage (desktop) ----
const SIDEBAR_KEY = "tf-sidebar-open";
const listeners = new Set<() => void>();
const sidebarStore = {
  subscribe(cb: () => void) {
    listeners.add(cb);
    return () => {
      listeners.delete(cb);
    };
  },
  get: () => localStorage.getItem(SIDEBAR_KEY) !== "false",
  set(open: boolean) {
    localStorage.setItem(SIDEBAR_KEY, String(open));
    listeners.forEach((l) => l());
  },
};

function isActive(pathname: string, href: string) {
  return href === "/manage" ? pathname === "/manage" : pathname.startsWith(href);
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { can, isLoading } = useCurrentUser();
  if (isLoading) {
    return <div className="grid gap-2">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-11" />)}</div>;
  }
  return (
    <nav aria-label="Main" className="grid gap-5">
      {NAV_GROUPS.map((group) => {
        const items = group.items.filter((i) => can(i.permission));
        if (items.length === 0) return null;
        return (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">{group.label}</p>
            <ul className="grid gap-1">
              {items.map(({ href, label, icon: Icon }) => {
                const active = isActive(pathname, href);
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      onClick={onNavigate}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-[15px] font-medium transition-colors",
                        active ? "bg-primary text-primary-foreground shadow-sm" : "text-foreground/80 hover:bg-muted hover:text-foreground",
                      )}
                    >
                      <Icon className={cn("size-[18px]", !active && "text-gold")} aria-hidden="true" />
                      {label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

/** Name of the current page (from the menu), shown in the navbar. */
function CurrentPage() {
  const pathname = usePathname();
  const item = NAV_GROUPS.flatMap((g) => g.items)
    .filter((i) => isActive(pathname, i.href))
    .sort((a, b) => b.href.length - a.href.length)[0];
  if (!item) return null;
  const Icon = item.icon;
  return (
    <p className="hidden items-center gap-2 border-l border-white/15 pl-4 font-medium text-white/90 md:flex">
      <Icon className="size-4 text-sidebar-primary" aria-hidden="true" />
      {item.label}
    </p>
  );
}

function SidebarHelp() {
  return (
    <p className="mt-auto rounded-xl bg-gold-soft p-3 text-sm text-accent-foreground">
      Need help? Call the manager on {RESTAURANT.phone}.
    </p>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const desktopOpen = useSyncExternalStore(sidebarStore.subscribe, sidebarStore.get, () => true);
  const [mobileOpen, setMobileOpen] = useState(false);

  // One button: on large screens it shows/hides the sidebar, on small screens it opens the menu drawer.
  function toggleSidebar() {
    if (window.matchMedia("(min-width: 1024px)").matches) sidebarStore.set(!desktopOpen);
    else setMobileOpen(true);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-50 rounded-md bg-primary px-3 py-2 text-primary-foreground focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Skip to main content
      </a>

      {/* Full-width top navbar */}
      <header className="sticky top-0 z-40 flex h-16 shrink-0 items-center gap-3 bg-sidebar px-3 text-sidebar-foreground shadow-md sm:px-5">
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleSidebar}
          aria-label="Show or hide menu"
          className="text-white hover:bg-sidebar-accent hover:text-white"
        >
          {desktopOpen ? <PanelLeftClose aria-hidden="true" className="hidden lg:block" /> : <PanelLeftOpen aria-hidden="true" className="hidden lg:block" />}
          <PanelLeftOpen aria-hidden="true" className="lg:hidden" />
        </Button>
        <Link href="/manage" className="rounded-lg">
          <Logo tone="dark" />
        </Link>
        <CurrentPage />
        <div className="ml-auto">
          <ProfileMenu tone="dark" />
        </div>
      </header>

      <div className="flex flex-1">
        {/* Closable sidebar (desktop) */}
        {desktopOpen && (
          <aside className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-64 shrink-0 flex-col gap-6 overflow-y-auto border-r bg-card p-4 lg:flex">
            <NavLinks />
            <SidebarHelp />
          </aside>
        )}

        {/* Menu drawer (phones and tablets) */}
        <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
          <SheetContent side="left" className="flex w-72 flex-col gap-6 p-4">
            <SheetHeader className="p-0">
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <Logo tone="light" />
            </SheetHeader>
            <NavLinks onNavigate={() => setMobileOpen(false)} />
            <SidebarHelp />
          </SheetContent>
        </Sheet>

        <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-4 outline-none animate-fade-in sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1500px]">
            <DeniedNotice />
            {children}
          </div>
        </main>
      </div>

      {/* Full-width footer */}
      <footer className="flex shrink-0 flex-col gap-1 border-t bg-card px-4 py-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p><Copyright suffix={RESTAURANT.name} /> · Staff workspace</p>
        <p className="flex gap-4">
          <span>{RESTAURANT.phone}</span>
          <a href="/" target="_blank" rel="noreferrer" className="hover:text-foreground hover:underline">Guest booking site</a>
        </p>
      </footer>
    </div>
  );
}
