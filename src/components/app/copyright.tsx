"use client";

import { RESTAURANT } from "@/lib/restaurant-config";
import { ClientOnly } from "./client-only";

function Year() {
  return <>{new Date().getFullYear()}</>;
}

/** "© 2026 Shradha". The year is read in the browser, because the page shell is prerendered. */
export function Copyright({ suffix }: { suffix?: string }) {
  return (
    <span>
      © <ClientOnly>{<Year />}</ClientOnly> {RESTAURANT.hotelName}
      {suffix && ` · ${suffix}`}
    </span>
  );
}
