/**
 * Booking amount for a table: its area's fixed fee, or 0 for walk-ins / no table.
 * `table` and `source` are SQL expressions (usually $n parameters).
 */
export const feeForTableSql = (table: string, source: string) =>
  `COALESCE((SELECT a.booking_fee FROM restaurant_tables t JOIN dining_areas a ON a.id = t.area_id
              WHERE t.id = ${table} AND ${source}::text <> 'walk_in'), 0)`;

// Reusable SELECT fragments that map snake_case columns to the camelCase API types.

export const RESERVATION_SELECT = `
  SELECT r.id,
         r.customer_id      AS "customerId",
         c.full_name        AS "customerName",
         c.phone            AS "customerPhone",
         c.notes            AS "customerNotes",
         r.table_id         AS "tableId",
         t.table_number     AS "tableNumber",
         a.name             AS "areaName",
         r.party_size       AS "partySize",
         r.starts_at        AS "startsAt",
         r.ends_at          AS "endsAt",
         r.status,
         r.source,
         r.special_requests AS "specialRequests",
         r.booking_fee::float8 AS "bookingFee",
         r.payment_status   AS "paymentStatus",
         r.payment_ref      AS "paymentRef",
         r.seated_at        AS "seatedAt",
         r.completed_at     AS "completedAt",
         r.created_at       AS "createdAt"
    FROM reservations r
    JOIN customers c          ON c.id = r.customer_id
    LEFT JOIN restaurant_tables t ON t.id = r.table_id
    LEFT JOIN dining_areas a  ON a.id = t.area_id`;

export const TABLE_SELECT = `
  SELECT t.id,
         t.area_id      AS "areaId",
         a.name         AS "areaName",
         t.table_number AS "tableNumber",
         t.min_capacity AS "minCapacity",
         t.max_capacity AS "maxCapacity",
         t.status,
         t.is_active    AS "isActive",
         t.notes
    FROM restaurant_tables t
    JOIN dining_areas a ON a.id = t.area_id`;

export const WAITLIST_SELECT = `
  SELECT w.id,
         w.customer_id         AS "customerId",
         c.full_name           AS "customerName",
         c.phone               AS "customerPhone",
         w.party_size          AS "partySize",
         w.preferred_area_id   AS "preferredAreaId",
         a.name                AS "preferredAreaName",
         w.quoted_wait_minutes AS "quotedWaitMinutes",
         w.status,
         w.notes,
         w.notified_at         AS "notifiedAt",
         w.created_at          AS "createdAt"
    FROM waitlist_entries w
    JOIN customers c ON c.id = w.customer_id
    LEFT JOIN dining_areas a ON a.id = w.preferred_area_id`;

export const CUSTOMER_SELECT = `
  SELECT c.id,
         c.full_name  AS "fullName",
         c.phone,
         c.email,
         c.notes,
         c.created_at AS "createdAt",
         COUNT(r.id) FILTER (WHERE r.status = 'completed')::int AS "totalVisits",
         COUNT(r.id) FILTER (WHERE r.status = 'no_show')::int   AS "noShows",
         MAX(r.starts_at) FILTER (WHERE r.status = 'completed') AS "lastVisitAt"
    FROM customers c
    LEFT JOIN reservations r ON r.customer_id = c.id`;
