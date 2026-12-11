"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { CalendarCheck, CheckCircle2, Clock, IndianRupee, Loader2, MapPin, Minus, Plus, Users } from "lucide-react";
import { z } from "zod";
import { FormField } from "@/components/app/form-field";
import { Notice } from "@/components/app/notice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApi } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useFormValidation } from "@/hooks/use-form-validation";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { addDays, formatLongDate, formatTime, parseDateInput, toDateInput } from "@/lib/datetime";
import { formatMoney } from "@/lib/format";
import { RESTAURANT } from "@/lib/restaurant-config";
import type { PublicArea } from "@/lib/types";
import { customerInputSchema, phoneSchema, upiRefSchema } from "@/lib/validation";
import { PaymentScanner } from "./payment-scanner";
import { cn } from "@/lib/utils";

interface Slot {
  startsAt: string;
  available: boolean;
}
interface GuestBooking {
  reference: number;
  name: string;
  partySize: number;
  startsAt: string;
  status: string;
  areaName: string | null;
  bookingFee: number;
  paymentStatus: string;
  paymentRef: string | null;
}

const dayChipFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });

/**
 * One-screen booking: people → day → seating area (with its fixed amount) → time → name & phone → done.
 * Times load automatically; nothing to search for.
 */
export function BookingWidget({ onBooked }: { onBooked?: () => void } = {}) {
  const { user } = useCurrentUser();
  const asGuest = user?.role === "customer";
  const [today] = useState(() => toDateInput(new Date()));
  const [people, setPeople] = useState(2);
  const [date, setDate] = useState(today);
  const [time, setTime] = useState<string | null>(null);
  const [form, setForm] = useState({ fullName: "", phone: "", email: "", specialRequests: "", paymentRef: "" });
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState<GuestBooking | null>(null);
  const [slotVersion, setSlotVersion] = useState(0);

  const [chosenAreaId, setChosenAreaId] = useState<number | null>(null);

  // Seating areas with their fixed amount and how many times are still free that day.
  const areasQ = useApi<PublicArea[]>(`/api/public/areas?${new URLSearchParams({ date, partySize: String(people) })}`, { signal: slotVersion });
  const areas = areasQ.data ?? [];
  // Keep the guest's choice while it still has free times; otherwise suggest the first area that does.
  const area =
    areas.find((a) => a.id === chosenAreaId && a.freeTimes > 0) ?? areas.find((a) => a.freeTimes > 0) ?? null;

  const { data, error, isLoading } = useApi<{ slots: Slot[] }>(
    area ? `/api/public/availability?${new URLSearchParams({ date, partySize: String(people), areaId: String(area.id) })}` : null,
    { signal: slotVersion },
  );
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const chooseDate = (d: string) => { setDate(d); setTime(null); };
  const choosePeople = (n: number) => { setPeople(Math.min(RESTAURANT.maxOnlinePartySize, Math.max(1, n))); setTime(null); };

  // Field-level validation for the details + payment steps (same rules as the server).
  const needsPayment = !!area && area.bookingFee > 0;
  const detailsSchema = z.object({
    ...(asGuest ? {} : { fullName: customerInputSchema.shape.fullName, phone: phoneSchema, email: customerInputSchema.shape.email }),
    specialRequests: z.string().max(500, "Please keep this under 500 characters"),
    ...(needsPayment ? { paymentRef: upiRefSchema } : {}),
  });
  const v = useFormValidation(detailsSchema, form);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!time) return;
    if (!v.validateAll()) {
      setMessage("Please check the fields marked in red.");
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const result = await apiFetch<GuestBooking>("/api/public/bookings", {
        method: "POST",
        body: {
          // Signed-in guests book as themselves; the server uses their account details.
          customer: asGuest ? undefined : { fullName: form.fullName, phone: form.phone, email: form.email },
          partySize: people,
          areaId: area?.id,
          startsAt: time,
          specialRequests: form.specialRequests,
          paymentRef: needsPayment ? form.paymentRef : undefined,
        },
      });
      setBooked(result);
      onBooked?.();
    } catch (err) {
      if (err instanceof ApiClientError) {
        // Server keys look like "customer.phone"; the form uses "phone".
        v.setServerErrors(Object.fromEntries(Object.entries(err.fieldErrors).map(([k, m]) => [k.replace(/^customer\./, ""), m])));
        if (err.status === 409) { setTime(null); setSlotVersion((v) => v + 1); } // that time just went; refresh the list
      }
      setMessage(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (booked) {
    return (
      <div className="rounded-2xl border bg-card p-6 shadow-lg animate-fade-in sm:p-8" role="status">
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-success-subtle p-3 text-success"><CheckCircle2 className="size-7" aria-hidden="true" /></span>
          <div>
            <h2 className="text-2xl font-bold text-primary-emphasis">You’re booked, {booked.name.split(" ")[0]}!</h2>
            <p className="text-muted-foreground">We look forward to seeing you.</p>
          </div>
        </div>
        <dl className="mt-6 grid gap-3 rounded-xl bg-muted p-4 sm:grid-cols-2">
          <Detail label="Booking number" value={String(booked.reference)} strong />
          <Detail label="When" value={`${formatLongDate(toDateInput(new Date(booked.startsAt)))}, ${formatTime(booked.startsAt)}`} />
          <Detail label="People" value={String(booked.partySize)} />
          <Detail label="Seating area" value={booked.areaName ?? "Chosen when you arrive"} />
          <Detail label="Booking amount" value={formatMoney(booked.bookingFee)} strong />
        </dl>
        {booked.bookingFee > 0 && (
          <Notice tone="success" className="mt-4" title={`Payment of ${formatMoney(booked.bookingFee)} sent (UPI ref ${booked.paymentRef})`}>
            Our team will confirm it shortly. This amount is deducted from your final bill.
          </Notice>
        )}
        <Notice tone="tip" className="mt-4">
          Please keep your booking number. With it and your phone number you can check or cancel this booking.
        </Notice>
        <div className="mt-6 flex flex-wrap gap-2">
          <Button asChild variant="outline"><Link href={asGuest ? "/account" : `/my-booking?ref=${booked.reference}`}>View my booking</Link></Button>
          <Button onClick={() => { setBooked(null); setTime(null); setForm({ fullName: "", phone: "", email: "", specialRequests: "", paymentRef: "" }); v.reset(); setSlotVersion((v) => v + 1); }}>
            Make another booking
          </Button>
        </div>
      </div>
    );
  }

  const slots = data?.slots ?? [];
  const lunch = slots.filter((s) => new Date(s.startsAt).getHours() < 17);
  const dinner = slots.filter((s) => new Date(s.startsAt).getHours() >= 17);
  const anyFree = slots.some((s) => s.available);

  return (
    <form id="book" onSubmit={submit} noValidate className="grid gap-6 rounded-2xl border bg-card p-5 shadow-lg sm:p-7">
      {/* 1. People */}
      <Step n={1} title="How many people?">
        <div className="flex items-center gap-3">
          <Button type="button" variant="outline" size="icon" aria-label="Fewer people" onClick={() => choosePeople(people - 1)} disabled={people <= 1}>
            <Minus aria-hidden="true" />
          </Button>
          <output aria-live="polite" className="min-w-24 text-center text-xl font-semibold">
            <Users className="mr-1.5 inline size-5 text-muted-foreground" aria-hidden="true" />
            {people} {people === 1 ? "person" : "people"}
          </output>
          <Button type="button" variant="outline" size="icon" aria-label="More people" onClick={() => choosePeople(people + 1)} disabled={people >= RESTAURANT.maxOnlinePartySize}>
            <Plus aria-hidden="true" />
          </Button>
        </div>
      </Step>

      {/* 2. Day */}
      <Step n={2} title="Which day?">
        <div className="flex flex-wrap gap-2">
          {days.map((d, i) => (
            <Chip key={d} selected={date === d} onClick={() => chooseDate(d)}>
              {i === 0 ? "Today" : i === 1 ? "Tomorrow" : dayChipFmt.format(parseDateInput(d))}
            </Chip>
          ))}
          <label className="sr-only" htmlFor="guest-date">Another date</label>
          <Input id="guest-date" type="date" min={today} max={addDays(today, RESTAURANT.bookAheadDays)} value={date}
            onChange={(e) => e.target.value && chooseDate(e.target.value)} className="w-auto" />
        </div>
      </Step>

      {/* 3. Seating area (dropdown with fixed amount per area) */}
      <Step n={3} title="Where would you like to sit?">
        <AreaPicker
          areas={areas}
          loading={areasQ.isLoading}
          error={areasQ.error}
          value={area}
          onChange={(id) => { setChosenAreaId(id); setTime(null); }}
          people={people}
        />
      </Step>

      {/* 4. Time */}
      <Step n={4} title="What time?" hint={`Tables are held for ${RESTAURANT.diningMinutes / 60} hours`}>
        {!area && !areasQ.isLoading && <Notice tone="info" title="Sorry, no seating area has a free table on this day">Please try another day.</Notice>}
        {error && <Notice tone="warning">{error}</Notice>}
        {isLoading && <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">{Array.from({ length: 10 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>}
        {data && !anyFree && (
          <Notice tone="info" title={slots.length === 0 ? "Sorry, booking for today has closed" : "Sorry, no tables are free on this day"}>
            {date !== addDays(today, RESTAURANT.bookAheadDays) && (
              <>Please try another day. <button type="button" className="font-semibold underline" onClick={() => chooseDate(addDays(date, 1))}>See the next day</button></>
            )}
          </Notice>
        )}
        {data && anyFree && (
          <div className="grid gap-3">
            {[["Lunch", lunch], ["Dinner", dinner]].map(([label, list]) =>
              (list as Slot[]).length ? (
                <div key={label as string}>
                  <p className="mb-1.5 text-sm font-medium text-muted-foreground">{label as string}</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                    {(list as Slot[]).map((s) => (
                      <Chip key={s.startsAt} selected={time === s.startsAt} disabled={!s.available}
                        onClick={() => setTime(s.startsAt)} label={s.available ? undefined : `${formatTime(s.startsAt)}, fully booked`}>
                        {formatTime(s.startsAt)}
                      </Chip>
                    ))}
                  </div>
                </div>
              ) : null,
            )}
            <p className="text-sm text-muted-foreground">Times shown faded are fully booked.</p>
          </div>
        )}
      </Step>

      {/* 4. Details (appears once a time is chosen) */}
      {time && asGuest && (
        <Notice tone="success" title={`Booking as ${user!.name}`}>We’ll use the details from your account. Just press “Confirm booking”.</Notice>
      )}
      {time && !asGuest && (
        <Step n={5} title="Your details">
          <div className="grid gap-4 animate-fade-in sm:grid-cols-2">
            <FormField id="g-name" label="Your name" required error={v.error("fullName")} onBlur={v.touch("fullName")}>
              {(p) => <Input {...p} autoComplete="name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />}
            </FormField>
            <FormField id="g-phone" label="Phone number" required error={v.error("phone")} onBlur={v.touch("phone")} hint="We only call if something changes">
              {(p) => <Input {...p} type="tel" inputMode="tel" autoComplete="tel" placeholder="+91 98200 11001" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />}
            </FormField>
            <FormField id="g-email" label="Email (optional)" error={v.error("email")} onBlur={v.touch("email")}>
              {(p) => <Input {...p} type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />}
            </FormField>
            <FormField id="g-req" label="Anything we should know? (optional)" error={v.error("specialRequests")} onBlur={v.touch("specialRequests")} hint="Allergies, birthday, high chair…">
              {(p) => <Textarea {...p} rows={1} value={form.specialRequests} onChange={(e) => setForm({ ...form, specialRequests: e.target.value })} />}
            </FormField>
          </div>
        </Step>
      )}

      {time && needsPayment && area && (
        <Step n={asGuest ? 5 : 6} title="Pay booking amount">
          <PaymentScanner
            amount={area.bookingFee}
            areaName={area.name}
            value={form.paymentRef}
            onChange={(paymentRef) => setForm({ ...form, paymentRef })}
            error={v.error("paymentRef")}
            onBlur={v.touch("paymentRef")}
          />
        </Step>
      )}

      {message && <Notice tone="warning">{message}</Notice>}

      <div className="flex flex-col gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="flex items-center gap-2 text-sm">
          <CalendarCheck className="size-4 text-primary" aria-hidden="true" />
          {time && area ? (
            <span>
              <strong>{people} {people === 1 ? "person" : "people"}</strong> · {formatLongDate(date)} · <strong>{formatTime(time)}</strong> · {area.name}
              <span className="ml-1.5 rounded-full bg-gold-soft px-2 py-0.5 font-semibold text-accent-foreground">{formatMoney(area.bookingFee)}</span>
            </span>
          ) : (
            <span className="text-muted-foreground">Choose a time to continue</span>
          )}
        </p>
        <Button type="submit" size="lg" disabled={!time || busy}>
          {busy ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Clock aria-hidden="true" />}
          Confirm booking
        </Button>
      </div>
    </form>
  );
}

function Step({ n, title, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-3 flex items-center gap-2.5">
        <span className="flex size-7 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">{n}</span>
        <span className="font-heading text-lg font-semibold text-primary-emphasis">{title}</span>
        {hint && <span className="hidden text-sm text-muted-foreground sm:inline">· {hint}</span>}
      </legend>
      {children}
    </fieldset>
  );
}

function Chip({ selected, disabled, onClick, label, children }: {
  selected: boolean;
  disabled?: boolean;
  onClick: () => void;
  label?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-10 rounded-lg border px-3 text-sm font-medium tabular-nums",
        selected ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card hover:border-primary/60 hover:bg-primary-subtle",
        disabled && "cursor-not-allowed border-dashed bg-muted text-muted-foreground/70 line-through hover:border-border hover:bg-muted",
      )}
    >
      {children}
    </button>
  );
}

function Detail({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className={cn("font-semibold", strong && "font-heading text-2xl text-primary-emphasis")}>{value}</dd>
    </div>
  );
}

/** Dropdown of seating areas with each one's fixed booking amount; full areas are shown but disabled. */
function AreaPicker({ areas, loading, error, value, onChange, people }: {
  areas: PublicArea[];
  loading: boolean;
  error?: string;
  value: PublicArea | null;
  onChange: (id: number) => void;
  people: number;
}) {
  if (error) return <Notice tone="warning">{error}</Notice>;
  if (loading) return <Skeleton className="h-12 w-full" />;
  return (
    <div className="grid gap-2">
      <label htmlFor="guest-area" className="sr-only">Seating area</label>
      <Select value={value ? String(value.id) : undefined} onValueChange={(v) => onChange(Number(v))}>
        <SelectTrigger id="guest-area" className="h-12! w-full text-base">
          <MapPin className="size-4 text-primary" aria-hidden="true" />
          {/* Compact label for the closed dropdown: "Balcony · ₹300" */}
          <SelectValue placeholder="Choose a seating area">
            {value && <span><span className="font-medium">{value.name}</span> · <span className="font-semibold">{formatMoney(value.bookingFee)}</span></span>}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {areas.map((a) => (
            <SelectItem key={a.id} value={String(a.id)} disabled={a.freeTimes === 0} className="py-2">
              <span className="grid w-[min(28rem,75vw)] grid-cols-[1fr_auto] items-center gap-x-4">
                <span className="font-medium">{a.name}</span>
                <span className="row-span-2 text-right font-semibold tabular-nums">{formatMoney(a.bookingFee)}</span>
                <span className="truncate text-sm text-muted-foreground">
                  {a.maxGroup < people
                    ? `Tables here seat up to ${a.maxGroup}`
                    : a.freeTimes === 0
                      ? "Fully booked on this day"
                      : a.description}
                </span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {value && (
        <figure className="relative mt-1 overflow-hidden rounded-xl border bg-muted">
          {value.imagePath && (
            <Image src={value.imagePath} alt={`${value.name} at ${RESTAURANT.name}`} width={800} height={340}
              sizes="(min-width: 1024px) 560px, 100vw" className="aspect-[16/7] w-full object-cover" />
          )}
          <figcaption className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-black/75 to-transparent p-3 pt-10 text-white">
            <span>
              <span className="block font-heading text-lg font-semibold">{value.name}</span>
              <span className="block text-sm text-white/85">{value.description}</span>
            </span>
            <span className="rounded-full bg-sidebar-primary px-3 py-1 text-sm font-bold text-sidebar-primary-foreground">{formatMoney(value.bookingFee)}</span>
          </figcaption>
        </figure>
      )}
      {value && (
        <p className="text-sm text-muted-foreground">
          <IndianRupee className="mr-1 inline size-4 align-[-3px] text-gold" aria-hidden="true" />
          Booking amount for {value.name}: <strong className="text-foreground">{formatMoney(value.bookingFee)}</strong> per booking. {RESTAURANT.bookingFeeNote}
        </p>
      )}
    </div>
  );
}
