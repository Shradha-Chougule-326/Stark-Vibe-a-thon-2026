import type { Metadata } from "next";
import { ClientOnly } from "@/components/app/client-only";
import { ListSkeleton } from "@/components/app/states";
import { ReservationsView } from "@/components/views/reservations-view";

export const metadata: Metadata = { title: "Bookings" };

export default function BookingsPage() {
  return (
    <ClientOnly fallback={<ListSkeleton rows={6} />}>
      <ReservationsView />
    </ClientOnly>
  );
}
