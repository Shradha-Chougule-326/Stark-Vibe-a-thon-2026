import { connection, NextResponse } from "next/server";
import { authorize } from "@/lib/api";
import { query } from "@/lib/db";
import type { FloorTable } from "@/lib/types";
import { TABLE_SELECT } from "@/server/sql";

/** Live floor plan: every active table with its seated party and next upcoming booking. */
export const GET = authorize("service.run", async () => {
  await connection();
  const rows = await query<FloorTable>(
    `SELECT ft.*, cur.current, nxt.next
       FROM (${TABLE_SELECT} WHERE t.is_active AND a.is_active) ft
       JOIN dining_areas da ON da.id = ft."areaId"
       LEFT JOIN LATERAL (
         SELECT json_build_object(
                  'id', r.id, 'customerName', c.full_name, 'partySize', r.party_size,
                  'startsAt', r.starts_at, 'endsAt', r.ends_at, 'seatedAt', r.seated_at) AS current
           FROM reservations r JOIN customers c ON c.id = r.customer_id
          WHERE r.table_id = ft.id AND r.status = 'seated'
          ORDER BY r.seated_at DESC LIMIT 1
       ) cur ON TRUE
       LEFT JOIN LATERAL (
         SELECT json_build_object(
                  'id', r.id, 'customerName', c.full_name, 'partySize', r.party_size,
                  'startsAt', r.starts_at, 'status', r.status) AS next
           FROM reservations r JOIN customers c ON c.id = r.customer_id
          WHERE r.table_id = ft.id AND r.status IN ('pending', 'confirmed') AND r.ends_at > NOW()
          ORDER BY r.starts_at LIMIT 1
       ) nxt ON TRUE
      ORDER BY da.sort_order, da.name, ft."tableNumber"`,
  );
  return NextResponse.json(rows);
});
