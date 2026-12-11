"use client";

import { useState } from "react";
import { BellRing, Hourglass, LayoutGrid, MoreHorizontal, Users, X } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/app/states";
import { StatusBadge } from "@/components/app/status-badge";
import { SeatDialog } from "@/components/features/seat-dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useApi } from "@/hooks/use-api";
import { useNow } from "@/hooks/use-now";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { formatDuration, minutesBetween } from "@/lib/datetime";
import type { WaitlistEntry } from "@/lib/types";
import { cn } from "@/lib/utils";

/** Walk-in guests waiting for a table, longest wait first. "Seat" picks the best free table in one click. */
export function WaitlistPanel({ signal, onChanged }: { signal: number; onChanged: () => void }) {
  const { data, error, isLoading, reload } = useApi<WaitlistEntry[]>("/api/waitlist", { refreshMs: 30_000, signal });
  const [choosing, setChoosing] = useState<WaitlistEntry | null>(null);
  const [removing, setRemoving] = useState<WaitlistEntry | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const now = useNow();

  async function action(entry: WaitlistEntry, body: object, success: (r: { tableNumber?: string }) => string) {
    setBusyId(entry.id);
    try {
      const result = await apiFetch<{ tableNumber?: string }>(`/api/waitlist/${entry.id}`, { method: "POST", body });
      toast.success(success(result));
      onChanged();
    } catch (err) {
      toast.error(errorMessage(err));
      throw err;
    } finally {
      setBusyId(null);
    }
  }
  const seat = (e: WaitlistEntry, tableId?: number) =>
    action(e, { action: "seat", tableId }, (r) => `${e.customerName} is now seated at table ${r.tableNumber}. Enjoy the meal!`);

  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (isLoading || !data) return <ListSkeleton rows={2} />;
  if (data.length === 0) {
    return <EmptyState icon={Hourglass} title="Nobody is waiting" description="If all tables are full, add walk-in guests here so nobody is forgotten." />;
  }

  return (
    <>
      <ol className="grid gap-2.5">
        {data.map((e, i) => {
          const waited = minutesBetween(e.createdAt, new Date(now));
          const overdue = waited > e.quotedWaitMinutes;
          return (
            <li key={e.id} className="rounded-xl border bg-card p-3 shadow-sm">
              <div className="flex items-start gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-subtle text-sm font-semibold text-primary-emphasis" aria-label={`Number ${i + 1} in line`}>
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {e.customerName} <span className="font-normal text-muted-foreground">· {e.partySize} people</span>
                  </p>
                  <p className={cn("text-sm", overdue ? "font-medium text-danger-emphasis" : "text-muted-foreground")}>
                    Waiting {formatDuration(waited)}{overdue ? ` (we said ${e.quotedWaitMinutes} min)` : ` of ${e.quotedWaitMinutes} min`}
                    {e.preferredAreaName && ` · likes ${e.preferredAreaName}`}
                  </p>
                  {e.notes && <p className="text-sm text-muted-foreground">{e.notes}</p>}
                </div>
                {e.status === "notified" && <StatusBadge kind="waitlist" status={e.status} />}
              </div>
              <div className="mt-2.5 flex items-center gap-2 pl-11">
                <Button size="sm" className="flex-1" disabled={busyId === e.id} onClick={() => seat(e).catch(() => {})}>
                  <Users aria-hidden="true" /> Seat now
                </Button>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon-sm" variant="ghost" aria-label={`More options for ${e.customerName}`}>
                      <MoreHorizontal aria-hidden="true" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    <DropdownMenuItem onSelect={() => setChoosing(e)}>
                      <LayoutGrid aria-hidden="true" /> Seat at a table I choose
                    </DropdownMenuItem>
                    {e.status === "waiting" && (
                      <DropdownMenuItem onSelect={() => action(e, { action: "notify" }, () => `Noted: ${e.customerName} has been called.`).catch(() => {})}>
                        <BellRing aria-hidden="true" /> I called them
                      </DropdownMenuItem>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem variant="destructive" onSelect={() => setRemoving(e)}>
                      <X aria-hidden="true" /> Remove from list
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </div>
            </li>
          );
        })}
      </ol>

      <SeatDialog
        open={choosing !== null}
        onOpenChange={(o) => !o && setChoosing(null)}
        title={`Seat ${choosing?.customerName ?? ""}`}
        description={`Group of ${choosing?.partySize ?? ""}. Choose a table that is free right now:`}
        partySize={choosing?.partySize ?? 1}
        preferredAreaId={choosing?.preferredAreaId}
        onSeat={(tableId) => seat(choosing!, tableId)}
      />
      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title="Remove from the waiting list?"
        description={`Use this if ${removing?.customerName ?? "the guest"} left or no longer wants a table.`}
        confirmLabel="Yes, remove"
        onConfirm={() => action(removing!, { action: "cancel" }, () => `${removing!.customerName} removed from the waiting list.`).catch(() => {})}
      />
    </>
  );
}
