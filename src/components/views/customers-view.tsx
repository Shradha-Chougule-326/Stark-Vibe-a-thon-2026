"use client";

import { useState } from "react";
import { Mail, Pencil, Phone, Plus, Search, StickyNote, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/app/states";
import { StatusBadge } from "@/components/app/status-badge";
import { CustomerFormDialog } from "@/components/features/customer-form-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi } from "@/hooks/use-api";
import { useCurrentUser } from "@/hooks/use-current-user";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { apiFetch, errorMessage } from "@/lib/api-client";
import { formatDateTime, formatDay } from "@/lib/datetime";
import type { Customer, Reservation } from "@/lib/types";

export function CustomersView() {
  const [search, setSearch] = useState("");
  const q = useDebouncedValue(search.trim(), 300);
  const { data, error, isLoading, reload } = useApi<Customer[]>(`/api/customers?q=${encodeURIComponent(q)}`);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState<Customer | null | undefined>(undefined); // undefined = closed, null = new
  const [deleting, setDeleting] = useState<Customer | null>(null);
  // Front-desk staff can view and edit guests; only managers can delete (the API enforces this too).
  const canDelete = useCurrentUser().can("guests.delete");

  return (
    <>
      <PageHeader
        title="Guests"
        description="Everyone who has booked or visited. Click a name to see their visits."
        actions={<Button onClick={() => setEditing(null)}><Plus aria-hidden="true" /> Add guest</Button>}
      />

      <div className="mb-4 grid max-w-md gap-1.5">
        <Label htmlFor="cust-search">Find a guest</Label>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
          <Input id="cust-search" type="search" placeholder="Type a name, phone or email" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-8" />
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}
      {isLoading && <ListSkeleton />}
      {data && data.length === 0 && (
        <EmptyState icon={Users} title={q ? "No guest found" : "No guests yet"}
          description={q ? "Check the spelling, or try the phone number instead." : "Guests are added automatically when you make a booking."} />
      )}
      {data && data.length > 0 && (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-sm">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60">
                <TableHead>Guest</TableHead>
                <TableHead className="hidden sm:table-cell">Contact</TableHead>
                <TableHead className="text-right">Visits</TableHead>
                <TableHead className="hidden text-right md:table-cell">Missed</TableHead>
                <TableHead className="hidden lg:table-cell">Last visit</TableHead>
                <TableHead><span className="sr-only">Actions</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((c) => (
                <TableRow key={c.id}>
                  <TableCell>
                    <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => setSelectedId(c.id)}>
                      {c.fullName}
                    </button>
                    {c.notes && <p className="max-w-xs truncate text-sm text-muted-foreground" title={c.notes}>{c.notes}</p>}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <p className="text-sm">{c.phone}</p>
                    {c.email && <p className="text-sm text-muted-foreground">{c.email}</p>}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{c.totalVisits}</TableCell>
                  <TableCell className="hidden text-right tabular-nums md:table-cell">
                    {c.noShows > 0 ? <span className="font-medium text-danger-emphasis">{c.noShows}</span> : 0}
                  </TableCell>
                  <TableCell className="hidden text-sm text-muted-foreground lg:table-cell">{c.lastVisitAt ? formatDay(c.lastVisitAt) : "—"}</TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button size="icon-sm" variant="ghost" aria-label={`Edit ${c.fullName}`} onClick={() => setEditing(c)}><Pencil aria-hidden="true" /></Button>
                      {canDelete && <Button size="icon-sm" variant="ghost" aria-label={`Delete ${c.fullName}`} onClick={() => setDeleting(c)}><Trash2 aria-hidden="true" /></Button>}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <CustomerDetailSheet customerId={selectedId} onClose={() => setSelectedId(null)} />
      <CustomerFormDialog open={editing !== undefined} onOpenChange={(o) => !o && setEditing(undefined)} customer={editing} onSaved={reload} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete guest?"
        description={`${deleting?.fullName ?? "This guest"} will be removed for good. (Guests with past bookings can't be deleted.)`}
        confirmLabel="Yes, delete"
        onConfirm={async () => {
          try {
            await apiFetch(`/api/customers/${deleting!.id}`, { method: "DELETE" });
            toast.success("Guest deleted.");
            reload();
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
    </>
  );
}

function CustomerDetailSheet({ customerId, onClose }: { customerId: number | null; onClose: () => void }) {
  const { data, error, isLoading } = useApi<Customer & { reservations: Reservation[] }>(customerId ? `/api/customers/${customerId}` : null);
  return (
    <Sheet open={customerId !== null} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{data?.fullName ?? "Guest"}</SheetTitle>
          <SheetDescription>Contact details and past visits</SheetDescription>
        </SheetHeader>
        <div className="grid gap-4 px-4 pb-6">
          {error && <ErrorState message={error} />}
          {isLoading && <Skeleton className="h-40" />}
          {data && (
            <>
              <div className="grid gap-1.5 text-sm">
                <p className="flex items-center gap-2"><Phone className="size-4 text-muted-foreground" aria-hidden="true" />{data.phone}</p>
                {data.email && <p className="flex items-center gap-2"><Mail className="size-4 text-muted-foreground" aria-hidden="true" />{data.email}</p>}
                {data.notes && <p className="flex items-start gap-2"><StickyNote className="mt-0.5 size-4 text-muted-foreground" aria-hidden="true" />{data.notes}</p>}
              </div>
              <dl className="grid grid-cols-3 gap-2 text-center">
                {[["Visits", data.totalVisits], ["Missed", data.noShows], ["Bookings", data.reservations.length]].map(([label, v]) => (
                  <div key={label} className="rounded-md bg-muted p-2">
                    <dd className="text-xl font-semibold tabular-nums">{v}</dd>
                    <dt className="text-sm text-muted-foreground">{label}</dt>
                  </div>
                ))}
              </dl>
              <h3 className="font-semibold">Past and upcoming bookings</h3>
              {data.reservations.length === 0 ? (
                <p className="text-sm text-muted-foreground">No bookings yet.</p>
              ) : (
                <ul className="divide-y rounded-md border">
                  {data.reservations.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 p-3 text-sm">
                      <div>
                        <p className="font-medium">{formatDateTime(r.startsAt)}</p>
                        <p className="text-sm text-muted-foreground">{r.partySize} people · {r.tableNumber ? `Table ${r.tableNumber}` : "No table"}</p>
                      </div>
                      <StatusBadge kind="reservation" status={r.status} />
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
