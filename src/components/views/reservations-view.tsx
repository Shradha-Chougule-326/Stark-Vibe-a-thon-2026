"use client";

import { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, MessageSquareText, Plus, Search } from "lucide-react";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/app/states";
import { PaymentBadge, RESERVATION_STATUS_META, StatusBadge } from "@/components/app/status-badge";
import { ReservationActions } from "@/components/features/reservation-actions";
import { ReservationFormDialog } from "@/components/features/reservation-form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useApi } from "@/hooks/use-api";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { formatMoney } from "@/lib/format";
import { addDays, dayRange, formatLongDate, formatTime, toDateInput } from "@/lib/datetime";
import { RESERVATION_STATUSES, type Reservation, type ReservationStatus } from "@/lib/types";

const SOURCE_LABEL = { phone: "Phone", online: "Online", walk_in: "Walk-in" } as const;

export function ReservationsView() {
  const [today] = useState(() => toDateInput(new Date()));
  const [date, setDate] = useState(today);
  const [status, setStatus] = useState<ReservationStatus | "all">("all");
  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const q = useDebouncedValue(search.trim(), 300);

  const { from, to } = dayRange(date);
  const params = new URLSearchParams({ from, to, status, q });
  const { data, error, isLoading, reload } = useApi<Reservation[]>(`/api/reservations?${params}`, { refreshMs: 60_000 });

  const active = data?.filter((r) => r.status !== "cancelled" && r.status !== "no_show") ?? [];
  const covers = active.reduce((sum, r) => sum + r.partySize, 0);

  return (
    <>
      <PageHeader
        title="Bookings"
        description={
          data ? `${formatLongDate(date)} · ${active.length} booking${active.length === 1 ? "" : "s"} · ${covers} people expected` : formatLongDate(date)
        }
        actions={
          <Button onClick={() => setCreateOpen(true)}>
            <Plus aria-hidden="true" /> New booking
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 rounded-xl border bg-card p-4 shadow-sm md:flex-row md:items-end">
        <div className="flex items-end gap-1.5">
          <Button variant="outline" size="icon" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <div className="grid gap-1.5">
            <Label htmlFor="res-filter-date">Date</Label>
            <Input id="res-filter-date" type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="w-40" />
          </div>
          <Button variant="outline" size="icon" aria-label="Next day" onClick={() => setDate(addDays(date, 1))}>
            <ChevronRight aria-hidden="true" />
          </Button>
          <Button variant="ghost" onClick={() => setDate(today)} disabled={date === today}>
            Today
          </Button>
        </div>
        <div className="grid gap-1.5 md:w-48">
          <Label htmlFor="res-filter-status">Show</Label>
          <Select value={status} onValueChange={(v) => setStatus(v as ReservationStatus | "all")}>
            <SelectTrigger id="res-filter-status" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All bookings</SelectItem>
              {RESERVATION_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {RESERVATION_STATUS_META[s].label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="res-filter-q">Find a guest</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input id="res-filter-q" type="search" placeholder="Type a name or phone number" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
          </div>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}
      {isLoading && <ListSkeleton />}
      {data && data.length === 0 && (
        <EmptyState
          icon={CalendarDays}
          title={q || status !== "all" ? "No bookings found" : "No bookings for this day yet"}
          description={q || status !== "all" ? "Try a different name, or choose “All bookings”." : "When you add a booking for this day, it will show up here."}
          action={
            <Button variant="outline" onClick={() => setCreateOpen(true)}>
              <Plus aria-hidden="true" /> New booking
            </Button>
          }
        />
      )}
      {data && data.length > 0 && (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-hidden rounded-xl border bg-card shadow-sm md:block">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/60">
                  <TableHead className="w-24">Time</TableHead>
                  <TableHead>Guest</TableHead>
                  <TableHead className="text-right">People</TableHead>
                  <TableHead>Table</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Booked by</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="font-medium tabular-nums">
                      {formatTime(r.startsAt)}
                      <div className="text-sm font-normal text-muted-foreground">to {formatTime(r.endsAt)}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-1.5 font-medium">
                        {r.customerName}
                        {r.specialRequests && <RequestHint text={r.specialRequests} />}
                      </div>
                      <div className="text-sm text-muted-foreground">{r.customerPhone}</div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{r.partySize}</TableCell>
                    <TableCell>
                      {r.tableNumber ? (
                        <>
                          <span className="font-medium">{r.tableNumber}</span>
                          <div className="text-sm text-muted-foreground">{r.areaName}</div>
                        </>
                      ) : (
                        <span className="text-sm text-muted-foreground">Not chosen yet</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <StatusBadge kind="reservation" status={r.status} />
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{SOURCE_LABEL[r.source]}</TableCell>
                    <TableCell className="text-right">
                      {r.bookingFee > 0 ? (
                        <div className="grid justify-items-end gap-1">
                          <span className="font-medium tabular-nums">{formatMoney(r.bookingFee)}</span>
                          <PaymentBadge status={r.paymentStatus} />
                          {r.paymentRef && <span className="text-xs text-muted-foreground">UTR {r.paymentRef}</span>}
                        </div>
                      ) : "—"}
                    </TableCell>
                    <TableCell>
                      <ReservationActions reservation={r} onChanged={reload} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Mobile cards */}
          <ul className="grid gap-3 md:hidden">
            {data.map((r) => (
              <li key={r.id} className="rounded-xl border bg-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold tabular-nums">
                      {formatTime(r.startsAt)} <span className="font-normal text-muted-foreground">· {r.partySize} people</span>
                    </p>
                    <p className="font-medium">{r.customerName}</p>
                    <p className="text-sm text-muted-foreground">{r.customerPhone}</p>
                  </div>
                  <StatusBadge kind="reservation" status={r.status} />
                </div>
                <p className="mt-2 text-sm">
                  {r.tableNumber ? `Table ${r.tableNumber} · ${r.areaName}` : "No table chosen yet"} · {SOURCE_LABEL[r.source]}
                  {r.bookingFee > 0 && ` · ${formatMoney(r.bookingFee)}`}
                </p>
                {r.specialRequests && <p className="mt-1 text-sm text-muted-foreground">“{r.specialRequests}”</p>}
                <div className="mt-3 border-t pt-3">
                  <ReservationActions reservation={r} onChanged={reload} />
                </div>
              </li>
            ))}
          </ul>
        </>
      )}

      <ReservationFormDialog open={createOpen} onOpenChange={setCreateOpen} defaultDate={date} onSaved={reload} />
    </>
  );
}

function RequestHint({ text }: { text: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button type="button" className="rounded text-primary" aria-label={`Special request: ${text}`}>
          <MessageSquareText className="size-4" aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent>{text}</TooltipContent>
    </Tooltip>
  );
}
