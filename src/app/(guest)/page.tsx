import Image from "next/image";
import { BadgeCheck, CalendarX2, Clock, Sparkles, Star, type LucideIcon } from "lucide-react";
import { ClientOnly } from "@/components/app/client-only";
import { BookingWidget } from "@/components/guest/booking-widget";
import { Skeleton } from "@/components/ui/skeleton";
import { RESTAURANT } from "@/lib/restaurant-config";

const PERKS: [LucideIcon, string][] = [
  [BadgeCheck, "Instant confirmation, no waiting for a call back"],
  [Sparkles, "The right table chosen for your group size"],
  [CalendarX2, "Plans changed? Cancel online in seconds"],
];

export default function GuestHomePage() {
  return (
    <>
      {/* Hero: restaurant photo with the hotel's name */}
      <section className="relative isolate -mx-4 -mt-8 overflow-hidden px-4 pt-10 pb-28 text-white sm:-mt-12 sm:rounded-b-3xl sm:px-10 sm:pt-16 sm:pb-36">
        <Image src="/images/restaurant-interior.jpg" alt="The Saffron Room dining room with warm lighting" fill priority sizes="100vw" className="-z-20 object-cover" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#0c1638]/95 via-[#14224f]/80 to-[#14224f]/40" aria-hidden="true" />
        <p className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold backdrop-blur-sm">
          <Star className="size-4 fill-sidebar-primary text-sidebar-primary" aria-hidden="true" /> {RESTAURANT.tagline}
        </p>
        <h1 className="mt-4 max-w-2xl text-4xl font-bold leading-tight sm:text-5xl">Book your table at {RESTAURANT.name}</h1>
        <p className="mt-3 max-w-xl text-lg text-white/85">
          Choose how many people, the day and a time. We pick the best table and confirm right away.
        </p>
        <p className="mt-4 inline-flex items-center gap-2 text-white/80">
          <Clock className="size-4" aria-hidden="true" /> Open daily, {RESTAURANT.openingTime}–23:30 · {RESTAURANT.hotelName}
        </p>
      </section>

      <div className="relative -mt-20 grid items-start gap-8 sm:-mt-24 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <ClientOnly fallback={<Skeleton className="h-[560px] rounded-2xl" />}>
          <BookingWidget />
        </ClientOnly>

        <aside className="grid gap-5 lg:pt-28">
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl shadow-lg">
            <Image src="/images/fine-dining.jpg" alt="Guests enjoying plated dishes and wine" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
          </div>
          <ul className="grid gap-3">
            {PERKS.map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-3">
                <span className="rounded-lg bg-primary-subtle p-2 text-primary"><Icon className="size-5" aria-hidden="true" /></span>
                <span>{text}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">
            More than {RESTAURANT.maxOnlinePartySize} people? Please call us on {RESTAURANT.phone}.
          </p>
        </aside>
      </div>
    </>
  );
}
