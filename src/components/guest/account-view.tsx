"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarCheck, CalendarDays, Clock, MapPin, PartyPopper, Users, XCircle } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { Notice } from "@/components/app/notice";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/app/states";
import { PaymentBadge, StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useNow } from "@/hooks/use-now";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { formatLongDate, formatTime, toDateInput } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import { RESTAURANT } from "@/lib/restaurant-config";
import type { PaymentStatus, ReservationStatus } from "@/lib/types";
import { BookingWidget } from "./booking-widget";

interface MyBookingRow {
  reference: number;
  partySize: number;
  startsAt: string;
  status: ReservationStatus;
  specialRequests: string | null;
  areaName: string | null;
  bookingFee: number;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
}

/** A signed-in guest's page: their bookings on the left, "book again" on the right. */
export function AccountView() {
  const { user } = useCurrentUser();
  const welcome = useSearchParams().get("welcome");
  const [signal, setSignal] = useState(0);
  const { data, error, isLoading, reload } = useApi<MyBookingRow[]>("/api/me/bookings", { signal });
  const [cancelling, setCancelling] = useState<MyBookingRow | null>(null);
  const now = useNow();

  const upcoming = data?.filter((b) => ["pending", "confirmed"].includes(b.status) && new Date(b.startsAt).getTime() >= now) ?? [];
  const past = data?.filter((b) => !upcoming.includes(b)) ?? [];

  return (
    <>
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-primary-emphasis sm:text-4xl">Hello{user ? `, ${user.name.split(" ")[0]}` : ""}</h1>
        <p className="mt-1 text-lg text-muted-foreground">Your table bookings at {RESTAURANT.name}, {RESTAURANT.hotelName}.</p>
      </div>
      {welcome && (
        <Notice tone="success" className="mb-6" title="Your account is ready!">
          From now on you can book with fewer steps, and every booking shows up here.
        </Notice>
      )}

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <section aria-labelledby="my-upcoming" className="grid gap-6">
          <div>
            <h2 id="my-upcoming" className="mb-3 flex items-center gap-2 text-xl font-semibold text-primary-emphasis">
              <CalendarCheck className="size-5 text-gold" aria-hidden="true" /> Upcoming
            </h2>
            {error && <ErrorState message={error} onRetry={reload} />}
            {isLoading && <ListSkeleton rows={2} />}
            {data && upcoming.length === 0 && (
              <EmptyState icon={PartyPopper} title="No upcoming bookings" description="Choose a day and time on the right to book your next visit." />
            )}
            <ul className="grid gap-3">
              {upcoming.map((b) => (
                <li key={b.reference} className="rounded-2xl border bg-card p-4 shadow-sm">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-heading text-xl font-semibold">{formatLongDate(toDateInput(new Date(b.startsAt)))}</p>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
                        <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden="true" />{formatTime(b.startsAt)}</span>
                        <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden="true" />{b.partySize} people</span>
                        {b.areaName && <span className="inline-flex items-center gap-1.5"><MapPin className="size-4" aria-hidden="true" />{b.areaName}</span>}
                        <span>Booking no. {b.reference}</span>
                      </p>
                      {b.bookingFee > 0 && (
                        <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                          Booking amount <strong>{formatMoney(b.bookingFee)}</strong> <PaymentBadge status={b.paymentStatus} />
                          <span className="text-muted-foreground">Deducted from your final bill.</span>
                        </p>
                      )}
                      {b.specialRequests && <p className="mt-1 text-sm">Your note: “{b.specialRequests}”</p>}
                    </div>
                    <StatusBadge kind="reservation" status={b.status} />
                  </div>
                  <Button variant="ghost" size="sm" className="mt-2 text-destructive hover:bg-danger-subtle hover:text-danger-emphasis" onClick={() => setCancelling(b)}>
                    <XCircle aria-hidden="true" /> Cancel booking
                  </Button>
                </li>
              ))}
            </ul>
          </div>

          {past.length > 0 && (
            <div>
              <h2 className="mb-3 flex items-center gap-2 text-xl font-semibold text-primary-emphasis">
                <CalendarDays className="size-5 text-gold" aria-hidden="true" /> Past visits
              </h2>
              <ul className="divide-y rounded-2xl border bg-card shadow-sm">
                {past.map((b) => (
                  <li key={b.reference} className="flex items-center justify-between gap-3 p-3.5">
                    <span>
                      <span className="block font-medium">{formatLongDate(toDateInput(new Date(b.startsAt)))}, {formatTime(b.startsAt)}</span>
                      <span className="text-sm text-muted-foreground">{b.partySize} people{b.areaName && ` · ${b.areaName}`} · Booking no. {b.reference}</span>
                    </span>
                    <StatusBadge kind="reservation" status={b.status} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

        <section aria-label="Book again">
          <h2 className="mb-3 text-xl font-semibold text-primary-emphasis">Book a table</h2>
          <BookingWidget onBooked={() => setSignal((s) => s + 1)} />
        </section>
      </div>

      <ConfirmDialog
        open={cancelling !== null}
        onOpenChange={(o) => !o && setCancelling(null)}
        title="Cancel this booking?"
        description="Your table will be given to other guests. You can always book again."
        confirmLabel="Yes, cancel it"
        onConfirm={async () => {
          try {
            await apiFetch(`/api/me/bookings/${cancelling!.reference}/cancel`, { method: "POST" });
            toast.success("Your booking has been cancelled. We hope to see you another time!");
            reload();
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
    </>
  );
}
