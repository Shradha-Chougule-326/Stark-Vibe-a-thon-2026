import type { PoolClient } from "pg";
import { query } from "@/lib/db";

export interface CandidateTable {
  id: number;
  tableNumber: string;
  areaId: number;
  areaName: string;
  maxCapacity: number;
}

/**
 * Free tables for a party and time range, best first:
 * preferred area, then tables that suit the group size (min ≤ party), then the smallest.
 */
export async function findFreeTables(
  client: PoolClient | undefined,
  opts: {
    partySize: number;
    startsAt: Date;
    endsAt: Date;
    seatNow?: boolean;
    excludeReservationId?: number | null;
    preferredAreaId?: number | null;
    /** Only tables in this area (guest chose a seating area). */
    onlyAreaId?: number | null;
  },
): Promise<CandidateTable[]> {
  return query<CandidateTable>(
    `SELECT t.id, t.table_number AS "tableNumber", t.area_id AS "areaId", a.name AS "areaName", t.max_capacity AS "maxCapacity"
       FROM restaurant_tables t
       JOIN dining_areas a ON a.id = t.area_id
      WHERE t.is_active AND a.is_active
        AND t.status <> 'out_of_service'
        AND t.max_capacity >= $1
        AND ($4::boolean = FALSE OR t.status = 'available')
        AND ($7::int IS NULL OR t.area_id = $7)
        AND NOT EXISTS (
          SELECT 1 FROM reservations r
           WHERE r.table_id = t.id
             AND r.status IN ('pending', 'confirmed', 'seated')
             AND ($5::int IS NULL OR r.id <> $5)
             AND tstzrange(r.starts_at, r.ends_at, '[)') && tstzrange($2, $3, '[)')
        )
      ORDER BY (t.area_id = $6) DESC NULLS LAST, (t.min_capacity <= $1) DESC, t.max_capacity, a.sort_order, t.table_number`,
    [opts.partySize, opts.startsAt, opts.endsAt, opts.seatNow ?? false, opts.excludeReservationId ?? null, opts.preferredAreaId ?? null, opts.onlyAreaId ?? null],
    client,
  );
}
