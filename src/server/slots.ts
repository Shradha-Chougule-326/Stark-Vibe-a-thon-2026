import { query } from "@/lib/db";
import { RESTAURANT } from "@/lib/restaurant-config";

export interface Slot {
  startsAt: string;
  available: boolean;
}

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** All bookable start times for a local date ("YYYY-MM-DD"). */
export function slotTimesFor(date: string): Date[] {
  const [y, mo, d] = date.split("-").map(Number);
  const out: Date[] = [];
  for (let m = toMinutes(RESTAURANT.openingTime); m <= toMinutes(RESTAURANT.lastBookingTime); m += RESTAURANT.slotMinutes) {
    out.push(new Date(y, mo - 1, d, Math.floor(m / 60), m % 60));
  }
  return out;
}

export function isValidSlot(startsAt: Date): boolean {
  const date = `${startsAt.getFullYear()}-${String(startsAt.getMonth() + 1).padStart(2, "0")}-${String(startsAt.getDate()).padStart(2, "0")}`;
  return slotTimesFor(date).some((s) => s.getTime() === startsAt.getTime());
}

/**
 * Is a suitable table free at each upcoming slot of the day? Past times (and times inside the
 * minimum notice) are left out, because guests can't book them. One query for tables, one for bookings.
 */
export async function availabilityFor(date: string, partySize: number, areaId?: number | null): Promise<Slot[]> {
  const slots = slotTimesFor(date);
  if (slots.length === 0) return [];
  const dayStart = slots[0];
  const dayEnd = new Date(slots[slots.length - 1].getTime() + RESTAURANT.diningMinutes * 60_000);

  const [tables, bookings] = await Promise.all([
    query<{ id: number }>(
      `SELECT t.id FROM restaurant_tables t JOIN dining_areas a ON a.id = t.area_id
        WHERE t.is_active AND a.is_active AND t.status <> 'out_of_service' AND t.max_capacity >= $1
          AND ($2::int IS NULL OR t.area_id = $2)`,
      [partySize, areaId ?? null],
    ),
    query<{ table_id: number; starts_at: Date; ends_at: Date }>(
      `SELECT table_id, starts_at, ends_at FROM reservations
        WHERE table_id IS NOT NULL AND status IN ('pending', 'confirmed', 'seated')
          AND starts_at < $2 AND ends_at > $1`,
      [dayStart, dayEnd],
    ),
  ]);

  const earliest = Date.now() + RESTAURANT.minNoticeMinutes * 60_000;
  return slots.filter((start) => start.getTime() >= earliest).map((start) => {
    const s = start.getTime();
    const e = s + RESTAURANT.diningMinutes * 60_000;
    const available = tables.some((t) => !bookings.some((b) => b.table_id === t.id && b.starts_at.getTime() < e && b.ends_at.getTime() > s));
    return { startsAt: start.toISOString(), available };
  });
}
