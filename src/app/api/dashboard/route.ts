import { NextResponse } from "next/server";
import { authorize, parseOrThrow } from "@/lib/api";
import { query, queryOne } from "@/lib/db";
import type { DashboardStats, Reservation, TableStatus } from "@/lib/types";
import { dateRangeQuerySchema } from "@/lib/validation";
import { RESERVATION_SELECT } from "@/server/sql";

/** Service overview for the day [from, to) supplied by the browser (its local day). */
export const GET = authorize("service.run", async (request: Request) => {
  const { from, to } = parseOrThrow(dateRangeQuerySchema, Object.fromEntries(new URL(request.url).searchParams));

  const [res, tables, wait, upcoming] = await Promise.all([
    queryOne<Omit<DashboardStats, "tables" | "totalTables" | "waitlistCount" | "longestWaitMinutes" | "upcoming">>(
      `SELECT COUNT(*) FILTER (WHERE status NOT IN ('cancelled'))::int                                  AS "reservationsToday",
              COALESCE(SUM(party_size) FILTER (WHERE status NOT IN ('cancelled', 'no_show')), 0)::int AS "coversToday",
              COUNT(*) FILTER (WHERE status = 'seated')::int                                           AS "seatedNow",
              COUNT(*) FILTER (WHERE status IN ('pending', 'confirmed') AND starts_at >= NOW())::int   AS "upcomingToday",
              COUNT(*) FILTER (WHERE status = 'no_show')::int                                          AS "noShowsToday",
              COUNT(*) FILTER (WHERE status = 'cancelled')::int                                        AS "cancelledToday"
         FROM reservations WHERE starts_at >= $1 AND starts_at < $2`,
      [from, to],
    ),
    query<{ status: TableStatus; count: number }>(
      `SELECT t.status, COUNT(*)::int AS count
         FROM restaurant_tables t JOIN dining_areas a ON a.id = t.area_id
        WHERE t.is_active AND a.is_active GROUP BY t.status`,
    ),
    queryOne<{ waitlistCount: number; longestWaitMinutes: number }>(
      `SELECT COUNT(*)::int AS "waitlistCount",
              COALESCE(FLOOR(EXTRACT(EPOCH FROM MAX(NOW() - created_at)) / 60), 0)::int AS "longestWaitMinutes"
         FROM waitlist_entries WHERE status IN ('waiting', 'notified')`,
    ),
    query<Reservation>(
      `${RESERVATION_SELECT}
        WHERE r.status IN ('pending', 'confirmed') AND r.starts_at < $1 AND r.ends_at > NOW()
        ORDER BY r.starts_at LIMIT 8`,
      [to],
    ),
  ]);

  const byStatus: Record<TableStatus, number> = { available: 0, occupied: 0, cleaning: 0, out_of_service: 0 };
  for (const t of tables) byStatus[t.status] = t.count;

  const body: DashboardStats = {
    ...res!,
    tables: byStatus,
    totalTables: tables.reduce((sum, t) => sum + t.count, 0),
    waitlistCount: wait!.waitlistCount,
    longestWaitMinutes: wait!.longestWaitMinutes,
    upcoming,
  };
  return NextResponse.json(body);
});
