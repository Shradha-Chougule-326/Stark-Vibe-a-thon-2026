import type { Metadata } from "next";
import { Suspense } from "react";
import { ClientOnly } from "@/components/app/client-only";
import { MyBooking } from "@/components/guest/my-booking";
import { Skeleton } from "@/components/ui/skeleton";

export const metadata: Metadata = { title: "My booking" };

export default function MyBookingPage() {
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-4xl font-bold text-primary-emphasis">My booking</h1>
      <p className="mt-2 text-lg text-muted-foreground">Check or cancel your booking. You need your phone number and booking number.</p>
      <div className="mt-6">
        <Suspense fallback={<Skeleton className="h-64 rounded-2xl" />}>
          <ClientOnly fallback={<Skeleton className="h-64 rounded-2xl" />}>
            <MyBooking />
          </ClientOnly>
        </Suspense>
      </div>
    </div>
  );
}
