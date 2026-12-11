"use client";

import { useState } from "react";
import { LayoutGrid, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/app/confirm-dialog";
import { PageHeader } from "@/components/app/page-header";
import { EmptyState, ErrorState, ListSkeleton } from "@/components/app/states";
import { StatusBadge, ToneBadge } from "@/components/app/status-badge";
import { AreaFormDialog, TableFormDialog } from "@/components/features/setup-forms";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import Image from "next/image";
import { useApi } from "@/hooks/use-api";
import { formatMoney } from "@/lib/format";
import { apiFetch, errorMessage } from "@/lib/api-client";
import type { DiningArea, RestaurantTable } from "@/lib/types";

type Deleting = { kind: "area"; item: DiningArea } | { kind: "table"; item: RestaurantTable } | null;

export function SetupView() {
  const areasQ = useApi<DiningArea[]>("/api/areas?includeInactive=true");
  const tablesQ = useApi<RestaurantTable[]>("/api/tables?includeInactive=true");
  const [editArea, setEditArea] = useState<DiningArea | null | undefined>(undefined);
  const [editTable, setEditTable] = useState<RestaurantTable | null | undefined>(undefined);
  const [deleting, setDeleting] = useState<Deleting>(null);
  const reloadAll = () => { areasQ.reload(); tablesQ.reload(); };

  const totalSeats = tablesQ.data?.filter((t) => t.isActive).reduce((s, t) => s + t.maxCapacity, 0) ?? 0;

  return (
    <>
      <PageHeader title="Restaurant setup" description={tablesQ.data ? `Add or change your tables and seating areas. ${tablesQ.data.filter((t) => t.isActive).length} tables in use · ${totalSeats} seats in total.` : "Add or change your tables and seating areas."} />

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-heading text-lg">Step 1 · Seating areas</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setEditArea(null)}><Plus aria-hidden="true" /> Add area</Button>
          </CardHeader>
          <CardContent>
            {areasQ.error && <ErrorState message={areasQ.error} onRetry={areasQ.reload} />}
            {areasQ.isLoading && <ListSkeleton rows={3} />}
            {areasQ.data?.length === 0 && <EmptyState icon={MapPin} title="No areas yet" description="Start by adding an area, like “Main Hall”." />}
            <ul className="divide-y">
              {areasQ.data?.map((a) => (
                <li key={a.id} className="flex items-center gap-3 py-3">
                  {a.imagePath ? (
                    <Image src={a.imagePath} alt="" width={96} height={64} className="h-12 w-16 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex h-12 w-16 shrink-0 items-center justify-center rounded-lg bg-muted"><MapPin className="size-4 text-muted-foreground" aria-hidden="true" /></span>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {a.name}
                      {!a.isActive && <ToneBadge tone="neutral">Hidden</ToneBadge>}
                    </p>
                    <p className="text-sm text-muted-foreground">{formatMoney(a.bookingFee)} per booking · {a.tableCount} table{a.tableCount === 1 ? "" : "s"}{a.description && ` · ${a.description}`}</p>
                  </div>
                  <Button size="icon-sm" variant="ghost" aria-label={`Edit ${a.name}`} onClick={() => setEditArea(a)}><Pencil aria-hidden="true" /></Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Delete ${a.name}`} onClick={() => setDeleting({ kind: "area", item: a })}><Trash2 aria-hidden="true" /></Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card className="xl:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="font-heading text-lg">Step 2 · Tables</CardTitle>
            <Button size="sm" onClick={() => setEditTable(null)} disabled={!areasQ.data?.length}><Plus aria-hidden="true" /> Add table</Button>
          </CardHeader>
          <CardContent>
            {tablesQ.error && <ErrorState message={tablesQ.error} onRetry={tablesQ.reload} />}
            {tablesQ.isLoading && <ListSkeleton rows={5} />}
            {tablesQ.data?.length === 0 && <EmptyState icon={LayoutGrid} title="No tables yet" description="Add your first table so you can start taking bookings." />}
            {tablesQ.data && tablesQ.data.length > 0 && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Table</TableHead>
                      <TableHead>Area</TableHead>
                      <TableHead className="text-right">People</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="hidden md:table-cell">Notes</TableHead>
                      <TableHead><span className="sr-only">Actions</span></TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {tablesQ.data.map((t) => (
                      <TableRow key={t.id} className={t.isActive ? undefined : "opacity-60"}>
                        <TableCell className="font-medium">{t.tableNumber}</TableCell>
                        <TableCell>{t.areaName}</TableCell>
                        <TableCell className="text-right tabular-nums">{t.minCapacity}–{t.maxCapacity}</TableCell>
                        <TableCell>{t.isActive ? <StatusBadge kind="table" status={t.status} /> : <ToneBadge tone="neutral">Hidden</ToneBadge>}</TableCell>
                        <TableCell className="hidden max-w-56 truncate text-sm text-muted-foreground md:table-cell" title={t.notes ?? undefined}>{t.notes ?? "—"}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button size="icon-sm" variant="ghost" aria-label={`Edit table ${t.tableNumber}`} onClick={() => setEditTable(t)}><Pencil aria-hidden="true" /></Button>
                            <Button size="icon-sm" variant="ghost" aria-label={`Delete table ${t.tableNumber}`} onClick={() => setDeleting({ kind: "table", item: t })}><Trash2 aria-hidden="true" /></Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <AreaFormDialog area={editArea} onClose={() => setEditArea(undefined)} onSaved={reloadAll} />
      <TableFormDialog table={editTable} areas={areasQ.data ?? []} onClose={() => setEditTable(undefined)} onSaved={reloadAll} />
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={deleting?.kind === "area" ? `Delete area "${deleting.item.name}"?` : `Delete table ${deleting?.kind === "table" ? deleting.item.tableNumber : ""}?`}
        description={deleting?.kind === "area"
          ? "You can only delete an area that has no tables. To keep it but stop using it, edit it and untick “open for guests”."
          : "Tables with past bookings can't be deleted. To stop using one, edit it and untick “in use”."}
        confirmLabel="Yes, delete"
        onConfirm={async () => {
          if (!deleting) return;
          try {
            await apiFetch(`/api/${deleting.kind === "area" ? "areas" : "tables"}/${deleting.item.id}`, { method: "DELETE" });
            toast.success(deleting.kind === "area" ? "Area deleted." : "Table deleted.");
            reloadAll();
          } catch (err) {
            toast.error(errorMessage(err));
          }
        }}
      />
    </>
  );
}
