"use client";

import { Check, Loader2, Users } from "lucide-react";
import { useApi } from "@/hooks/use-api";
import type { RestaurantTable } from "@/lib/types";
import { cn } from "@/lib/utils";

type AvailableTable = RestaurantTable & { goodFit: boolean };

/**
 * Lists tables free for the given party and time slot (smallest suitable first) as a radio group.
 * `allowNone` adds an "Assign later" option.
 */
export function TablePicker({
  name,
  partySize,
  startsAt,
  durationMinutes = 90,
  seatNow = false,
  excludeReservationId,
  preferredAreaId,
  value,
  onChange,
  allowNone = false,
  currentTable,
  invalid,
  describedBy,
}: {
  name: string;
  partySize: number;
  startsAt: string | null;
  durationMinutes?: number;
  seatNow?: boolean;
  excludeReservationId?: number;
  preferredAreaId?: number | null;
  value: number | null;
  onChange: (tableId: number | null) => void;
  allowNone?: boolean;
  /** Table already assigned (shown even if no longer free, so the user sees the conflict). */
  currentTable?: { id: number; tableNumber: string } | null;
  invalid?: boolean;
  describedBy?: string;
}) {
  const ready = startsAt && partySize >= 1 && partySize <= 50;
  const params = ready
    ? new URLSearchParams({
        startsAt,
        partySize: String(partySize),
        durationMinutes: String(durationMinutes),
        seatNow: String(seatNow),
        ...(excludeReservationId ? { excludeReservationId: String(excludeReservationId) } : {}),
      })
    : null;
  const { data, error, isLoading } = useApi<AvailableTable[]>(params ? `/api/tables/available?${params}` : null);

  if (!ready) {
    return <p className="text-sm text-muted-foreground">Enter the number of people and the time to see free tables.</p>;
  }
  if (isLoading) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Looking for free tables…
      </p>
    );
  }
  if (error) return <p className="text-sm text-destructive">{error}</p>;

  const tables = [...(data ?? [])].sort((a, b) => {
    // Preferred area first, then good fits, then the API's smallest-first order.
    const pa = preferredAreaId ? Number(b.areaId === preferredAreaId) - Number(a.areaId === preferredAreaId) : 0;
    return pa || Number(b.goodFit) - Number(a.goodFit);
  });
  const currentMissing = currentTable && value === currentTable.id && !tables.some((t) => t.id === currentTable.id);

  return (
    <div
      role="radiogroup"
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto p-0.5 sm:grid-cols-3"
    >
      {allowNone && (
        <Option name={name} checked={value === null} onSelect={() => onChange(null)} title="Decide later" subtitle="No table yet" />
      )}
      {currentMissing && (
        <Option
          name={name}
          checked
          onSelect={() => onChange(currentTable.id)}
          title={`Table ${currentTable.tableNumber}`}
          subtitle="Not free at this time"
          warn
        />
      )}
      {tables.map((t) => (
        <Option
          key={t.id}
          name={name}
          checked={value === t.id}
          onSelect={() => onChange(t.id)}
          title={`Table ${t.tableNumber}`}
          subtitle={`${t.areaName} · ${t.minCapacity}–${t.maxCapacity} seats`}
          tag={t.goodFit ? "Good size" : undefined}
        />
      ))}
      {tables.length === 0 && !allowNone && (
        <p className="col-span-full rounded-md border border-dashed p-3 text-sm text-muted-foreground">
          Sorry, no table for {partySize} {partySize === 1 ? "person" : "people"} is free {seatNow ? "right now" : "at this time"}. Try a different time, or add the guests to the waiting list.
        </p>
      )}
    </div>
  );
}

function Option({
  name,
  checked,
  onSelect,
  title,
  subtitle,
  tag,
  warn,
}: {
  name: string;
  checked: boolean;
  onSelect: () => void;
  title: string;
  subtitle: string;
  tag?: string;
  warn?: boolean;
}) {
  return (
    <label
      className={cn(
        "relative flex min-h-14 cursor-pointer flex-col justify-center rounded-md border bg-card px-3 py-2 text-left text-sm transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50 hover:border-primary/60",
        checked && "border-primary bg-accent",
        warn && "border-destructive/60 bg-danger-subtle",
      )}
    >
      <input type="radio" name={name} checked={checked} onChange={onSelect} className="sr-only" />
      <span className="flex items-center gap-1.5 font-medium">
        {checked && <Check className="size-4 text-primary" aria-hidden="true" />}
        {title}
      </span>
      <span className={cn("text-sm text-muted-foreground", warn && "text-danger-emphasis")}>
        {subtitle.includes("seats") && <Users className="mr-1 inline size-3" aria-hidden="true" />}
        {subtitle}
      </span>
      {tag && (
        <span className="absolute top-1.5 right-1.5 rounded bg-success-subtle px-1.5 text-sm font-medium text-success-emphasis">
          {tag}
        </span>
      )}
    </label>
  );
}
