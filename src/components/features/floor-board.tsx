"use client";

import { useState } from "react";
import { AlarmClock, CalendarClock, CheckCircle2, LayoutGrid, MoreHorizontal, Sparkles, UserPlus, Users, Wrench } from "lucide-react";
import { toast } from "sonner";
import { Notice } from "@/components/app/notice";
import { EmptyState, ErrorState, GridSkeleton } from "@/components/app/states";
import { StatusBadge, TABLE_STATUS_META } from "@/components/app/status-badge";
import { runReservationAction } from "@/components/features/reservation-actions";
import { WalkInDialog } from "@/components/features/walk-in-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useApi } from "@/hooks/use-api";
import { useNow } from "@/hooks/use-now";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { formatDuration, formatTime, isSameDay, minutesBetween } from "@/lib/datetime";
import { TABLE_STATUSES, type FloorTable, type TableStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

/** A booking starting within this many minutes is flagged on its table. */
const SOON_MINUTES = 60;

const STATUS_BORDER: Record<TableStatus, string> = {
  available: "border-t-success",
  occupied: "border-t-destructive",
  cleaning: "border-t-warning",
  out_of_service: "border-t-neutral-emphasis/30",
};

/** Live tables grouped by area, filterable by status, with one main action per table. */
export function FloorBoard({ signal, onChanged }: { signal: number; onChanged: () => void }) {
  const { data, error, isLoading, reload } = useApi<FloorTable[]>("/api/floor", { refreshMs: 30_000, signal });
  const [filter, setFilter] = useState<TableStatus | "all">("all");
  const [walkInTable, setWalkInTable] = useState<FloorTable | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const now = useNow();

  const counts = Object.fromEntries(TABLE_STATUSES.map((s) => [s, data?.filter((t) => t.status === s).length ?? 0])) as Record<TableStatus, number>;
  const visible = data?.filter((t) => filter === "all" || t.status === filter) ?? [];
  // Group by area, keeping the API's area order.
  const groups = [...new Map(visible.map((t) => [t.areaId, t.areaName])).entries()].map(([id, name]) => ({
    id,
    name,
    tables: visible.filter((t) => t.areaId === id),
  }));
  const overdueCount = data?.filter((t) => t.current && new Date(t.current.endsAt).getTime() < now).length ?? 0;

  async function act(table: FloorTable, fn: () => Promise<unknown>, success: string) {
    setBusyId(table.id);
    try {
      await fn();
      toast.success(success);
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }
  const setStatus = (t: FloorTable, status: TableStatus, msg: string) =>
    act(t, () => apiFetch(`/api/tables/${t.id}/status`, { method: "PATCH", body: { status } }), msg);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (isLoading || !data) return <GridSkeleton count={6} />;

  return (
    <div className="space-y-4">
      {overdueCount > 0 && (
        <Notice tone="warning" title={`${overdueCount} table${overdueCount === 1 ? " has" : "s have"} stayed longer than planned`}>
          Check whether the guests are about to leave. Someone may have booked the table next.
        </Notice>
      )}

      {/* Status filter, which doubles as the colour legend */}
      <div role="group" aria-label="Show tables" className="flex flex-wrap gap-2">
        <FilterChip active={filter === "all"} onClick={() => setFilter("all")} label={`All (${data.length})`} />
        {TABLE_STATUSES.map((s) => {
          const Icon = TABLE_STATUS_META[s].icon;
          return (
            <FilterChip key={s} active={filter === s} onClick={() => setFilter(s)}
              label={<><Icon className="size-4" aria-hidden="true" />{TABLE_STATUS_META[s].label} ({counts[s]})</>} />
          );
        })}
      </div>

      {groups.length === 0 && (
        <EmptyState icon={LayoutGrid} title="No tables to show" description="No table matches this filter. Choose “All” to see every table." />
      )}

      {groups.map((g) => (
        <section key={g.id} aria-labelledby={`area-${g.id}`}>
          <h3 id={`area-${g.id}`} className="mb-2 text-lg font-semibold text-primary-emphasis">
            {g.name} <span className="font-sans text-sm font-normal text-muted-foreground">· {g.tables.length} table{g.tables.length === 1 ? "" : "s"}</span>
          </h3>
          <ul className="grid grid-cols-1 gap-4 @md:grid-cols-2 @3xl:grid-cols-3 @6xl:grid-cols-4">
            {g.tables.map((t) => (
              <TableCard
                key={t.id}
                table={t}
                now={now}
                busy={busyId === t.id}
                onWalkIn={() => setWalkInTable(t)}
                onGuestsLeft={() => act(t, () => runReservationAction(t.current!.id, "complete"), `Thank you! Table ${t.tableNumber} is now marked for cleaning.`)}
                onReady={() => setStatus(t, "available", `Table ${t.tableNumber} is clean and free again.`)}
                onOutOfUse={() => setStatus(t, "out_of_service", `Table ${t.tableNumber} is now marked “not in use”.`)}
              />
            ))}
          </ul>
        </section>
      ))}

      <WalkInDialog table={walkInTable} onOpenChange={(o) => !o && setWalkInTable(null)} onSeated={onChanged} />
    </div>
  );
}

function FilterChip({ active, onClick, label }: { active: boolean; onClick: () => void; label: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium",
        active ? "border-primary bg-primary text-primary-foreground shadow-sm" : "bg-card hover:border-primary/50 hover:bg-primary-subtle",
      )}
    >
      {label}
    </button>
  );
}

function sittingText(minutes: number) {
  return minutes < 1 ? "Just sat down." : `Sat down ${formatDuration(minutes)} ago.`;
}

function TableCard({ table: t, now, busy, onWalkIn, onGuestsLeft, onReady, onOutOfUse }: {
  table: FloorTable;
  now: number;
  busy: boolean;
  onWalkIn: () => void;
  onGuestsLeft: () => void;
  onReady: () => void;
  onOutOfUse: () => void;
}) {
  const nextIn = t.next ? minutesBetween(new Date(now).toISOString(), new Date(t.next.startsAt)) : null;
  const soon = nextIn !== null && nextIn <= SOON_MINUTES;
  const overdue = t.current ? new Date(t.current.endsAt).getTime() < now : false;

  return (
    <li className={cn("flex flex-col rounded-xl border border-t-4 bg-card p-3.5 shadow-sm transition-shadow hover:shadow-md", STATUS_BORDER[t.status])}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-heading text-xl font-bold" title={t.notes ?? undefined}>{t.tableNumber}</p>
          <p className="flex items-center gap-1 whitespace-nowrap text-sm text-muted-foreground">
            <Users className="size-4" aria-hidden="true" /> {t.minCapacity === t.maxCapacity ? t.maxCapacity : `${t.minCapacity}–${t.maxCapacity}`} seats
          </p>
        </div>
        <StatusBadge kind="table" status={t.status} />
      </div>

      <div className="mt-3 flex-1 space-y-2 text-sm">
        {t.current && (
          <div className={cn("rounded-lg p-2.5", overdue ? "bg-danger-subtle text-danger-emphasis" : "bg-muted")}>
            <p className="font-semibold">{t.current.customerName} · {t.current.partySize} people</p>
            <p>
              {sittingText(minutesBetween(t.current.seatedAt ?? t.current.startsAt, new Date(now)))}{" "}
              {overdue ? `Planned to leave by ${formatTime(t.current.endsAt)}.` : `Expected to leave around ${formatTime(t.current.endsAt)}.`}
            </p>
          </div>
        )}
        {t.next && isSameDay(t.next.startsAt, now) && (
          <p className={cn("flex items-start gap-1.5 rounded-lg px-2.5 py-1.5", soon ? "bg-warning-subtle font-medium text-warning-emphasis" : "text-muted-foreground")}>
            {soon ? <AlarmClock className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> : <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden="true" />}
            <span>
              {soon ? "Booked soon: " : "Next booking: "}
              {formatTime(t.next.startsAt)} for {t.next.customerName} ({t.next.partySize})
            </span>
          </p>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        {t.status === "available" && (
          <>
            <Button className="flex-1" disabled={busy} onClick={onWalkIn}>
              <UserPlus aria-hidden="true" /> Seat guests here
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`More options for table ${t.tableNumber}`}>
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={onOutOfUse}>
                  <Wrench aria-hidden="true" /> Mark as not in use
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        )}
        {t.status === "occupied" && t.current && (
          <Button className="flex-1" variant="outline" disabled={busy} onClick={onGuestsLeft}>
            <CheckCircle2 aria-hidden="true" /> Guests left
          </Button>
        )}
        {t.status === "cleaning" && (
          <Button className="flex-1" variant="secondary" disabled={busy} onClick={onReady}>
            <Sparkles aria-hidden="true" /> Cleaning done
          </Button>
        )}
        {t.status === "out_of_service" && (
          <Button className="flex-1" variant="outline" disabled={busy} onClick={onReady}>
            <CheckCircle2 aria-hidden="true" /> Use this table again
          </Button>
        )}
      </div>
    </li>
  );
}
