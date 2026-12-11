"use client";

import Link from "next/link";
import { useCallback, useState } from "react";
import { CalendarCheck, CalendarDays, Hourglass, LayoutGrid, type LucideIcon, Plus, UserPlus, UtensilsCrossed } from "lucide-react";
import { Notice } from "@/components/app/notice";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/app/states";
import { StatusBadge } from "@/components/app/status-badge";
import { FloorBoard } from "@/components/features/floor-board";
import { ReservationActions } from "@/components/features/reservation-actions";
import { ReservationFormDialog } from "@/components/features/reservation-form-dialog";
import { WaitlistFormDialog } from "@/components/features/waitlist-form-dialog";
import { WaitlistPanel } from "@/components/features/waitlist-panel";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi } from "@/hooks/use-api";
import { dayRange, formatLongDate, formatTime, toDateInput } from "@/lib/datetime";
import type { DashboardStats } from "@/lib/types";

/**
 * The workspace for a shift, top to bottom: numbers, alerts, guests arriving next and the
 * waiting list, then every table. All panels refresh together after any action.
 */
export function TodayView() {
  const [today] = useState(() => toDateInput(new Date()));
  const [signal, setSignal] = useState(0);
  const refreshAll = useCallback(() => setSignal((s) => s + 1), []);
  const { from, to } = dayRange(today);
  const { data, error, reload } = useApi<DashboardStats>(`/api/dashboard?${new URLSearchParams({ from, to })}`, {
    refreshMs: 30_000,
    signal,
  });
  const [bookOpen, setBookOpen] = useState(false);
  const [waitOpen, setWaitOpen] = useState(false);

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-primary-emphasis">{greeting()}</h1>
          <p className="mt-1 text-muted-foreground">{formatLongDate(today)}. Everything for today is on this screen.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setWaitOpen(true)}>
            <UserPlus aria-hidden="true" /> Add to waiting list
          </Button>
          <Button onClick={() => setBookOpen(true)}>
            <Plus aria-hidden="true" /> New booking
          </Button>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}

      <section aria-label="Today in numbers" className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={CalendarDays} label="Bookings today" value={data?.reservationsToday} detail={data && `${data.upcomingToday} still to arrive`} />
        <Stat icon={UtensilsCrossed} label="People expected" value={data?.coversToday} detail={data && `${data.cancelledToday} cancelled · ${data.noShowsToday} didn’t come`} />
        <Stat icon={LayoutGrid} label="Free tables" value={data?.tables.available} detail={data && `out of ${data.totalTables} tables`} />
        <Stat icon={Hourglass} label="Waiting for a table" value={data?.waitlistCount} detail={data && (data.waitlistCount ? `Longest wait ${data.longestWaitMinutes} min` : "Nobody waiting")} />
      </section>

      {data && <AttentionList stats={data} />}

      {/* Simple order: who is arriving and who is waiting, then all tables. No inner scrollbars. */}
      <div className="grid items-start gap-5 lg:grid-cols-2">
          <Panel
            title="Arriving next"
            count={data?.upcoming.length}
            action={<Button asChild variant="link" size="sm"><Link href="/manage/bookings">All bookings</Link></Button>}
          >
            {!data && !error && <ListSkeleton rows={3} />}
            {data && data.upcoming.length === 0 && (
              <EmptyState icon={CalendarCheck} title="No more guests expected today" description="Everyone booked for today has arrived or the booking is closed." />
            )}
            {data && data.upcoming.length > 0 && (
              <ul className="divide-y">
                {data.upcoming.map((r) => (
                  <li key={r.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold">
                          <span className="tabular-nums">{formatTime(r.startsAt)}</span> · {r.customerName}
                        </p>
                        <p className="text-sm text-muted-foreground">
                          {r.partySize} people · {r.tableNumber ? `Table ${r.tableNumber}` : "Table chosen on arrival"}
                          {r.specialRequests && ` · “${r.specialRequests}”`}
                        </p>
                      </div>
                      <StatusBadge kind="reservation" status={r.status} />
                    </div>
                    <div className="mt-2">
                      <ReservationActions reservation={r} onChanged={refreshAll} />
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            title="Waiting list"
            count={data?.waitlistCount}
            action={<Button variant="outline" size="sm" onClick={() => setWaitOpen(true)}><Plus aria-hidden="true" /> Add</Button>}
          >
            <WaitlistPanel signal={signal} onChanged={refreshAll} />
          </Panel>
      </div>

      <div className="mt-5">
        <Panel title="Tables" description="Live status. Press the button on a table to update it.">
          <FloorBoard signal={signal} onChanged={refreshAll} />
        </Panel>
      </div>

      <ReservationFormDialog open={bookOpen} onOpenChange={setBookOpen} defaultDate={today} onSaved={refreshAll} />
      <WaitlistFormDialog open={waitOpen} onOpenChange={setWaitOpen} onSaved={refreshAll} />
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

function Panel({ title, description, count, action, children }: {
  title: string;
  description?: string;
  count?: number;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="@container rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="mb-3 flex items-start justify-between gap-2">
        <div>
          <h2 className="text-xl font-semibold text-primary-emphasis">
            {title}
            {count !== undefined && <span className="ml-2 rounded-full bg-gold-soft px-2 py-0.5 font-sans text-sm font-semibold text-accent-foreground">{count}</span>}
          </h2>
          {description && <p className="text-sm text-muted-foreground">{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

function Stat({ icon: Icon, label, value, detail }: { icon: LucideIcon; label: string; value?: number; detail?: string | false }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border bg-card p-3.5 shadow-sm">
      <span className="rounded-lg bg-gold-soft p-2 text-gold">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-muted-foreground">{label}</p>
        {value === undefined ? <Skeleton className="h-7 w-12" /> : <p className="text-2xl font-bold leading-tight text-primary-emphasis tabular-nums">{value}</p>}
        <p className="truncate text-sm text-muted-foreground">{detail || " "}</p>
      </div>
    </div>
  );
}

/** Short, friendly alerts so staff know what to do first. */
function AttentionList({ stats }: { stats: DashboardStats }) {
  const items: React.ReactNode[] = [];
  const unconfirmed = stats.upcoming.filter((r) => r.status === "pending").length;

  if (stats.waitlistCount > 0 && stats.longestWaitMinutes >= 20) {
    items.push(
      <Notice key="wait" tone="warning" title={`A guest has been waiting ${stats.longestWaitMinutes} minutes`}>
        Please check the waiting list below and seat them as soon as a table is free.
      </Notice>,
    );
  }
  if (stats.tables.cleaning > 0) {
    items.push(
      <Notice key="clean" tone="info" title={`${stats.tables.cleaning} table${stats.tables.cleaning === 1 ? " is" : "s are"} being cleaned`}>
        Press “Cleaning done” on the table when it is ready for guests again.
      </Notice>,
    );
  }
  if (unconfirmed > 0) {
    items.push(
      <Notice key="pending" tone="tip" title={`${unconfirmed} booking${unconfirmed === 1 ? " is" : "s are"} not confirmed yet`}>
        Call the guest{unconfirmed === 1 ? "" : "s"}, then press “Confirm” in “Arriving next”.
      </Notice>,
    );
  }
  if (items.length === 0) return null;
  return (
    <section aria-label="Needs your attention" className="mb-4 grid gap-2.5 lg:grid-cols-3">
      {items}
    </section>
  );
}
