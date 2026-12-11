"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/app/form-field";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { reservationInputSchema } from "@/lib/validation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { combineDateTime, durationMinutes, formatDuration, formatTime, nextQuarterHour, toDateInput, toTimeInput } from "@/lib/datetime";
import type { Reservation, ReservationSource } from "@/lib/types";
import { CustomerFields, emptyCustomer, type CustomerDraft } from "./customer-fields";
import { TablePicker } from "./table-picker";

const DURATIONS = [60, 90, 120, 150, 180];
const SOURCE_LABELS: Record<ReservationSource, string> = { phone: "Phone", online: "Online", walk_in: "Walk-in" };

export function ReservationFormDialog({
  open,
  onOpenChange,
  reservation,
  defaultDate,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pass to edit; omit to create. */
  reservation?: Reservation | null;
  defaultDate?: string;
  onSaved: (r: Reservation) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{reservation ? "Change booking" : "New booking"}</DialogTitle>
          <DialogDescription>
            {reservation ? `Booking for ${reservation.customerName}` : "Fill in the guest's details and choose a time. Fields marked * are required."}
          </DialogDescription>
        </DialogHeader>
        {open && (
          <ReservationForm
            reservation={reservation ?? null}
            defaultDate={defaultDate}
            onCancel={() => onOpenChange(false)}
            onSaved={(r) => {
              onSaved(r);
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ReservationForm({
  reservation,
  defaultDate,
  onCancel,
  onSaved,
}: {
  reservation: Reservation | null;
  defaultDate?: string;
  onCancel: () => void;
  onSaved: (r: Reservation) => void;
}) {
  const initialStart = reservation ? new Date(reservation.startsAt) : nextQuarterHour();
  const [customer, setCustomer] = useState<CustomerDraft>(
    reservation ? { fullName: reservation.customerName, phone: reservation.customerPhone, email: "" } : emptyCustomer,
  );
  const [partySize, setPartySize] = useState(String(reservation?.partySize ?? 2));
  const [date, setDate] = useState(
    reservation ? toDateInput(initialStart) : (defaultDate ?? toDateInput(initialStart)),
  );
  const [time, setTime] = useState(toTimeInput(initialStart));
  const [duration, setDuration] = useState(
    String(reservation ? durationMinutes(reservation.startsAt, reservation.endsAt) : 90),
  );
  const [tableId, setTableId] = useState<number | null>(reservation?.tableId ?? null);
  const [source, setSource] = useState<ReservationSource>(reservation?.source ?? "phone");
  const [status, setStatus] = useState<"pending" | "confirmed">(
    reservation?.status === "pending" ? "pending" : "confirmed",
  );
  const [specialRequests, setSpecialRequests] = useState(reservation?.specialRequests ?? "");
  const [submitting, setSubmitting] = useState(false);

  const startsAt = combineDateTime(date, time);
  const v = useFormValidation(reservationInputSchema, {
    customer, partySize, startsAt: startsAt ?? "", durationMinutes: duration, tableId, source, status, specialRequests,
  });
  const debouncedParty = useDebouncedValue(Number(partySize), 300);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!v.validateAll() || !startsAt) return;
    setSubmitting(true);
    try {
      const body = {
        customer,
        partySize: Number(partySize),
        startsAt,
        durationMinutes: Number(duration),
        tableId,
        source,
        status,
        specialRequests,
      };
      const saved = reservation
        ? await apiFetch<Reservation>(`/api/reservations/${reservation.id}`, { method: "PUT", body })
        : await apiFetch<Reservation>("/api/reservations", { method: "POST", body });
      toast.success(reservation ? "Booking updated." : `Booking saved! ${saved.customerName} is expected at ${formatTime(saved.startsAt)}.`);
      onSaved(saved);
    } catch (err) {
      if (err instanceof ApiClientError) v.setServerErrors(err.fieldErrors);
      toast.error(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FormValidation value={v}>
    <form onSubmit={submit} noValidate className="grid gap-5">
      <fieldset className="grid gap-4">
        <legend className="mb-2 font-heading text-base font-semibold text-primary-emphasis">1. Guest</legend>
        <CustomerFields idPrefix="res" value={customer} onChange={setCustomer} showEmail={!reservation} />
      </fieldset>

      <fieldset className="grid gap-4">
        <legend className="mb-2 font-heading text-base font-semibold text-primary-emphasis">2. When & where</legend>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <FormField id="res-party" label="People" required field="partySize">
            {(p) => (
              <Input {...p} type="number" inputMode="numeric" min={1} max={50} value={partySize}
                onChange={(e) => setPartySize(e.target.value)} />
            )}
          </FormField>
          <FormField id="res-date" label="Date" required field="startsAt">
            {(p) => <Input {...p} type="date" value={date} onChange={(e) => setDate(e.target.value)} />}
          </FormField>
          <FormField id="res-time" label="Time" required>
            {(p) => <Input {...p} type="time" step={900} value={time} onChange={(e) => setTime(e.target.value)} />}
          </FormField>
          <FormField id="res-duration" label="Stay length" field="durationMinutes">
            {(p) => (
              <Select value={duration} onValueChange={setDuration}>
                <SelectTrigger {...p} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {DURATIONS.map((d) => (
                    <SelectItem key={d} value={String(d)}>
                      {formatDuration(d)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
        </div>

        <div className="grid gap-1.5">
          <span className="text-sm font-medium" id="res-table-label">
            Table
          </span>
          <div aria-labelledby="res-table-label">
            <TablePicker
              name="res-table"
              partySize={debouncedParty}
              startsAt={startsAt}
              durationMinutes={Number(duration)}
              excludeReservationId={reservation?.id}
              value={tableId}
              onChange={setTableId}
              allowNone
              currentTable={reservation?.tableId ? { id: reservation.tableId, tableNumber: reservation.tableNumber! } : null}
              invalid={!!v.error("tableId")}
            />
          </div>
          {v.error("tableId") && <p className="text-sm text-destructive">{v.error("tableId")}</p>}
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField id="res-source" label="How did they book?">
            {(p) => (
              <Select value={source} onValueChange={(v) => setSource(v as ReservationSource)}>
                <SelectTrigger {...p} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(SOURCE_LABELS).map(([v, label]) => (
                    <SelectItem key={v} value={v}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </FormField>
          <FormField id="res-status" label="Booking status">
            {(p) => (
              <Select value={status} onValueChange={(v) => setStatus(v as "pending" | "confirmed")}>
                <SelectTrigger {...p} className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="confirmed">Confirmed</SelectItem>
                  <SelectItem value="pending">Not confirmed yet</SelectItem>
                </SelectContent>
              </Select>
            )}
          </FormField>
        </div>

        <FormField id="res-requests" label="Special requests (optional)" field="specialRequests"
          hint="For example: allergies, birthday, window seat">
          {(p) => (
            <Textarea {...p} rows={2} value={specialRequests} onChange={(e) => setSpecialRequests(e.target.value)} />
          )}
        </FormField>
      </fieldset>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          {submitting && <Loader2 className="animate-spin" aria-hidden="true" />}
          {reservation ? "Save changes" : "Save booking"}
        </Button>
      </DialogFooter>
    </form>
    </FormValidation>
  );
}
