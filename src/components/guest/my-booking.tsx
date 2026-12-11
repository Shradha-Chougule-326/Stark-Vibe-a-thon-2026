"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Loader2, Search, XCircle } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { FormField } from "@/components/app/form-field";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { lookupSchema } from "@/server/public-booking";
import { Notice } from "@/components/app/notice";
import { PaymentBadge, StatusBadge } from "@/components/app/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useNow } from "@/hooks/use-now";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { formatLongDate, formatTime, toDateInput } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import { RESTAURANT } from "@/lib/restaurant-config";
import type { PaymentStatus, ReservationStatus } from "@/lib/types";

interface GuestBooking {
  reference: number;
  name: string;
  partySize: number;
  startsAt: string;
  status: ReservationStatus;
  specialRequests: string | null;
  areaName: string | null;
  bookingFee: number;
  paymentStatus: PaymentStatus;
  paymentRef: string | null;
}

export function MyBooking() {
  const [reference, setReference] = useState(useSearchParams().get("ref") ?? "");
  const [phone, setPhone] = useState("");
  const [booking, setBooking] = useState<GuestBooking | null>(null);
  const v = useFormValidation(lookupSchema, { phone, reference });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const now = useNow();

  async function find(e: React.FormEvent) {
    e.preventDefault();
    if (!v.validateAll()) return;
    setBusy(true);
    setMessage(null);
    try {
      setBooking(await apiFetch<GuestBooking>(`/api/public/bookings?${new URLSearchParams({ phone, reference })}`));
    } catch (err) {
      setBooking(null);
      if (err instanceof ApiClientError) v.setServerErrors(err.fieldErrors);
      setMessage(err instanceof ApiClientError && err.status === 404
        ? "We couldn’t find a booking with this number and phone. Please check both and try again."
        : errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const canCancel = booking && ["pending", "confirmed"].includes(booking.status) && new Date(booking.startsAt).getTime() > now;

  return (
    <div className="grid gap-5">
      <FormValidation value={v}>
      <form onSubmit={find} noValidate className="grid gap-4 rounded-2xl border bg-card p-5 shadow-sm sm:grid-cols-[1fr_1fr_auto] sm:items-start">
        <FormField id="mb-ref" label="Booking number" required field="reference">
          {(p) => <Input {...p} inputMode="numeric" value={reference} onChange={(e) => setReference(e.target.value)} />}
        </FormField>
        <FormField id="mb-phone" label="Phone number" required field="phone">
          {(p) => <Input {...p} type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />}
        </FormField>
        <Button type="submit" disabled={busy} className="sm:mt-[26px]">
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Search aria-hidden="true" />} Find
        </Button>
      </form>
      </FormValidation>

      {message && <Notice tone="warning">{message}</Notice>}

      {booking && (
        <div className="rounded-2xl border bg-card p-6 shadow-sm animate-fade-in">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm text-muted-foreground">Booking number {booking.reference}</p>
              <h2 className="text-2xl font-bold text-primary-emphasis">{booking.name}</h2>
            </div>
            <StatusBadge kind="reservation" status={booking.status} />
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-3 rounded-xl bg-muted p-4 sm:grid-cols-3">
            <div><dt className="text-sm text-muted-foreground">Date</dt><dd className="font-semibold">{formatLongDate(toDateInput(new Date(booking.startsAt)))}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Time</dt><dd className="font-semibold">{formatTime(booking.startsAt)}</dd></div>
            <div><dt className="text-sm text-muted-foreground">People</dt><dd className="font-semibold">{booking.partySize}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Seating area</dt><dd className="font-semibold">{booking.areaName ?? "Chosen on arrival"}</dd></div>
            <div><dt className="text-sm text-muted-foreground">Booking amount</dt><dd className="font-semibold">{formatMoney(booking.bookingFee)}{booking.bookingFee > 0 && <PaymentBadge status={booking.paymentStatus} className="ml-2" />}</dd></div>
          </dl>
          {booking.specialRequests && <p className="mt-3 text-sm">Your note: “{booking.specialRequests}”</p>}
          <div className="mt-5 flex flex-wrap gap-2">
            {canCancel ? (
              <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
                <XCircle aria-hidden="true" /> Cancel this booking
              </Button>
            ) : (
              <p className="text-sm text-muted-foreground">To change this booking, please call us on {RESTAURANT.phone}.</p>
            )}
            <Button asChild variant="outline"><Link href="/">Make a new booking</Link></Button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Cancel your booking?"
        description="Your table will be given to other guests. You can always make a new booking."
        confirmLabel="Yes, cancel it"
        onConfirm={async () => {
          try {
            const updated = await apiFetch<GuestBooking>(`/api/public/bookings/${booking!.reference}/cancel`, { method: "POST", body: { phone } });
            setBooking(updated);
            toast.success("Your booking has been cancelled. We hope to see you another time!");
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
    </div>
  );
}
