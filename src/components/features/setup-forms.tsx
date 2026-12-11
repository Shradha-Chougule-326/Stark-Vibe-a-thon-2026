"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { FormField } from "@/components/app/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import Image from "next/image";
import { FormValidation } from "@/components/app/form-validation";
import { useFormValidation } from "@/hooks/use-form-validation";
import { ApiClientError, apiFetch, errorMessage } from "@/lib/api-client";
import { areaInputSchema, tableInputSchema } from "@/lib/validation";
import { AREA_IMAGES } from "@/lib/restaurant-config";
import type { DiningArea, RestaurantTable } from "@/lib/types";

/** Shared submit handling: field validation first, then loading state, server errors and toasts. */
function useSubmit(onDone: () => void, v: ReturnType<typeof useFormValidation>) {
  const [busy, setBusy] = useState(false);
  async function submit(fn: () => Promise<unknown>, success: string) {
    if (!v.validateAll()) return;
    setBusy(true);
    try {
      await fn();
      toast.success(success);
      onDone();
    } catch (err) {
      if (err instanceof ApiClientError) v.setServerErrors(err.fieldErrors);
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }
  return { busy, submit };
}

function ActiveCheckbox({ id, checked, onChange, label }: { id: string; checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label htmlFor={id} className="flex min-h-10 cursor-pointer items-center gap-2 text-sm">
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-4 accent-primary" />
      {label}
    </label>
  );
}

function FormButtons({ busy, onCancel, label }: { busy: boolean; onCancel: () => void; label: string }) {
  return (
    <DialogFooter>
      <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>Cancel</Button>
      <Button type="submit" disabled={busy}>
        {busy && <Loader2 className="animate-spin" aria-hidden="true" />}
        {label}
      </Button>
    </DialogFooter>
  );
}

export function AreaFormDialog({ area, onClose, onSaved }: { area: DiningArea | null | undefined; onClose: () => void; onSaved: () => void }) {
  return (
    <Dialog open={area !== undefined} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{area ? "Edit area" : "Add area"}</DialogTitle>
          <DialogDescription>A part of the restaurant, such as the main hall, patio or a private room.</DialogDescription>
        </DialogHeader>
        {area !== undefined && <AreaForm area={area} onCancel={onClose} onSaved={() => { onSaved(); onClose(); }} />}
      </DialogContent>
    </Dialog>
  );
}

function AreaForm({ area, onCancel, onSaved }: { area: DiningArea | null; onCancel: () => void; onSaved: () => void }) {
  const [name, setName] = useState(area?.name ?? "");
  const [description, setDescription] = useState(area?.description ?? "");
  const [sortOrder, setSortOrder] = useState(String(area?.sortOrder ?? 0));
  const [bookingFee, setBookingFee] = useState(String(area?.bookingFee ?? 0));
  const [imagePath, setImagePath] = useState<string>(area?.imagePath ?? "none");
  const [isActive, setIsActive] = useState(area?.isActive ?? true);
  const body = { name, description, sortOrder: Number(sortOrder), isActive, bookingFee: Number(bookingFee), imagePath: imagePath === "none" ? null : imagePath };
  const v = useFormValidation(areaInputSchema, { ...body, bookingFee });
  const { busy, submit } = useSubmit(onSaved, v);

  return (
    <FormValidation value={v}>
    <form noValidate className="grid gap-4" onSubmit={(e) => {
      e.preventDefault();
      submit(
        () => (area ? apiFetch(`/api/areas/${area.id}`, { method: "PUT", body }) : apiFetch("/api/areas", { method: "POST", body })),
        area ? "Area saved." : "New area added.",
      );
    }}>
      <FormField id="area-name" label="Name" required field="name">
        {(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} />}
      </FormField>
      <FormField id="area-desc" label="Description" field="description">
        {(p) => <Textarea {...p} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />}
      </FormField>
      <div className="grid grid-cols-2 items-end gap-4">
        <FormField id="area-photo" label="Photo shown to guests" field="imagePath">
          {(p) => (
            <div className="grid grid-cols-[1fr_auto] items-center gap-3">
              <Select value={imagePath} onValueChange={setImagePath}>
                <SelectTrigger {...p} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No photo</SelectItem>
                  {AREA_IMAGES.map((img) => <SelectItem key={img.path} value={img.path}>{img.label}</SelectItem>)}
                </SelectContent>
              </Select>
              {imagePath !== "none" && (
                <Image src={imagePath} alt="" width={96} height={64} className="h-12 w-18 rounded-md object-cover" />
              )}
            </div>
          )}
        </FormField>
        <FormField id="area-fee" label="Booking amount (₹)" required field="bookingFee" hint="Fixed amount per booking. 0 = free">
          {(p) => <Input {...p} type="number" inputMode="decimal" min={0} step={50} value={bookingFee} onChange={(e) => setBookingFee(e.target.value)} />}
        </FormField>
        <FormField id="area-sort" label="Order in lists" field="sortOrder" hint="1 shows first, 2 next…">
          {(p) => <Input {...p} type="number" min={0} value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />}
        </FormField>
        <ActiveCheckbox id="area-active" checked={isActive} onChange={setIsActive} label="Area is open for guests" />
      </div>
      <FormButtons busy={busy} onCancel={onCancel} label={area ? "Save changes" : "Add area"} />
    </form>
    </FormValidation>
  );
}

export function TableFormDialog({ table, areas, onClose, onSaved }: {
  table: RestaurantTable | null | undefined; areas: DiningArea[]; onClose: () => void; onSaved: () => void;
}) {
  return (
    <Dialog open={table !== undefined} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{table ? `Edit table ${table.tableNumber}` : "Add table"}</DialogTitle>
          <DialogDescription>We use the number of seats to suggest the right table for each group.</DialogDescription>
        </DialogHeader>
        {table !== undefined && <TableForm table={table} areas={areas} onCancel={onClose} onSaved={() => { onSaved(); onClose(); }} />}
      </DialogContent>
    </Dialog>
  );
}

function TableForm({ table, areas, onCancel, onSaved }: { table: RestaurantTable | null; areas: DiningArea[]; onCancel: () => void; onSaved: () => void }) {
  const [areaId, setAreaId] = useState(table ? String(table.areaId) : areas[0] ? String(areas[0].id) : "");
  const [tableNumber, setTableNumber] = useState(table?.tableNumber ?? "");
  const [minCapacity, setMin] = useState(String(table?.minCapacity ?? 1));
  const [maxCapacity, setMax] = useState(String(table?.maxCapacity ?? 4));
  const [notes, setNotes] = useState(table?.notes ?? "");
  const [isActive, setIsActive] = useState(table?.isActive ?? true);
  const body = { areaId: Number(areaId), tableNumber, minCapacity: Number(minCapacity), maxCapacity: Number(maxCapacity), notes, isActive };
  const v = useFormValidation(tableInputSchema, { ...body, areaId, minCapacity, maxCapacity });
  const { busy, submit } = useSubmit(onSaved, v);

  return (
    <FormValidation value={v}>
    <form noValidate className="grid gap-4" onSubmit={(e) => {
      e.preventDefault();
      submit(
        () => (table ? apiFetch(`/api/tables/${table.id}`, { method: "PUT", body }) : apiFetch("/api/tables", { method: "POST", body })),
        table ? "Table saved." : "New table added.",
      );
    }}>
      <div className="grid grid-cols-2 gap-4">
        <FormField id="tbl-number" label="Table number" required field="tableNumber">
          {(p) => <Input {...p} value={tableNumber} onChange={(e) => setTableNumber(e.target.value)} placeholder="e.g. M7" />}
        </FormField>
        <FormField id="tbl-area" label="Area" required field="areaId">
          {(p) => (
            <Select value={areaId} onValueChange={setAreaId}>
              <SelectTrigger {...p} className="w-full"><SelectValue placeholder="Choose area" /></SelectTrigger>
              <SelectContent>
                {areas.map((a) => <SelectItem key={a.id} value={String(a.id)}>{a.name}{a.isActive ? "" : " (closed)"}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
        </FormField>
        <FormField id="tbl-min" label="Fewest people" required field="minCapacity">
          {(p) => <Input {...p} type="number" inputMode="numeric" min={1} max={50} value={minCapacity} onChange={(e) => setMin(e.target.value)} />}
        </FormField>
        <FormField id="tbl-max" label="Most people" required field="maxCapacity">
          {(p) => <Input {...p} type="number" inputMode="numeric" min={1} max={50} value={maxCapacity} onChange={(e) => setMax(e.target.value)} />}
        </FormField>
      </div>
      <FormField id="tbl-notes" label="Notes (optional)" field="notes">
        {(p) => <Textarea {...p} rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      </FormField>
      <ActiveCheckbox id="tbl-active" checked={isActive} onChange={setIsActive} label="Table is in use (untick to hide it from bookings)" />
      <FormButtons busy={busy} onCancel={onCancel} label={table ? "Save changes" : "Add table"} />
    </form>
    </FormValidation>
  );
}
