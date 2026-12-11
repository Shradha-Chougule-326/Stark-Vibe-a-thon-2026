import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";
import { ClientOnly } from "@/components/app/client-only";
import { Copyright } from "@/components/app/copyright";
import { Logo } from "@/components/app/logo";
import { ProfileMenu } from "@/components/app/profile-menu";
import { RESTAURANT } from "@/lib/restaurant-config";

export default function GuestLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-30 border-b border-sidebar-border bg-sidebar text-sidebar-foreground">
        <div className="flex h-16 w-full items-center gap-3 px-4 sm:px-6">
          <Link href="/" className="rounded-lg">
            <Logo tone="dark" />
          </Link>
          <nav aria-label="Guest" className="ml-auto flex items-center gap-1 text-sm font-medium sm:gap-2">
            <Link href="/" className="whitespace-nowrap rounded-lg px-2.5 py-2 hover:bg-sidebar-accent sm:px-3"><span className="sm:hidden">Book</span><span className="hidden sm:inline">Book a table</span></Link>
            <Link href="/my-booking" className="hidden whitespace-nowrap rounded-lg px-2.5 py-2 hover:bg-sidebar-accent sm:inline sm:px-3">Find my booking</Link>
            <ClientOnly fallback={<span className="h-10 w-36" />}>
              <ProfileMenu tone="dark" />
            </ClientOnly>
          </nav>
        </div>
      </header>

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 animate-fade-in sm:py-12">{children}</main>

      <footer className="border-t bg-card">
        <div className="flex w-full flex-col gap-3 px-4 py-6 sm:px-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" /> Open daily {RESTAURANT.openingTime}–23:30</span>
            <span className="inline-flex items-center gap-1.5"><Phone className="size-4" aria-hidden="true" /> {RESTAURANT.phone}</span>
            <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" /> {RESTAURANT.hotelName}, {RESTAURANT.address}</span>
          </div>
          <Copyright />
        </div>
      </footer>
    </div>
  );
}
