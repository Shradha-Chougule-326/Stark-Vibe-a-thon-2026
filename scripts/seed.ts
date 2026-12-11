/**
 * Seeds the database with demo data.
 *
 *   npm run db:seed        -> seeds only when the database is empty (safe to re-run)
 *   npm run db:seed:fresh  -> DELETES all app data and re-seeds from scratch
 *
 * Reservation times are relative to the moment the seeder runs, so the
 * dashboard and floor plan always show a "live" service.
 */
import { Client } from "pg";
import { hashPassword } from "../src/lib/auth";
import { dbConfigFromEnv } from "../src/lib/db";

const fresh = process.argv.includes("--fresh");

const MINUTE = 60_000;
const now = new Date();
now.setSeconds(0, 0);
/** Time offset from now, rounded to the nearest 15 minutes. */
const at = (minutesFromNow: number) => {
  const d = new Date(now.getTime() + minutesFromNow * MINUTE);
  d.setMinutes(Math.round(d.getMinutes() / 15) * 15, 0, 0);
  return d;
};
const addMinutes = (d: Date, m: number) => new Date(d.getTime() + m * MINUTE);
/** A local wall-clock time on a day relative to today. */
const onDay = (dayOffset: number, hours: number, minutes = 0) => {
  const d = new Date(now);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hours, minutes, 0, 0);
  return d;
};

// `fee` = fixed booking amount (₹) per booking in that area. Balcony is last in the list so
// the area indexes used below stay stable; `sort` controls the display order.
const areas = [
  { name: "Main Hall", description: "Central dining room near the open kitchen", sort: 1, fee: 200, image: "/images/areas/main-hall.jpg" },
  { name: "Patio", description: "Covered garden seating", sort: 3, fee: 250, image: "/images/areas/patio.jpg" },
  { name: "Private Dining", description: "Private room for groups and celebrations", sort: 4, fee: 1000, image: "/images/areas/private-dining.jpg" },
  { name: "Bar Counter", description: "High seats along the bar", sort: 5, fee: 100, image: "/images/areas/bar-counter.jpg" },
  { name: "Balcony", description: "Open-air balcony with a city view", sort: 2, fee: 300, image: "/images/areas/balcony.jpg" },
];

// [area index, table number, min, max, notes]
const tables: [number, string, number, number, string | null][] = [
  [0, "M1", 1, 2, "Window side"],
  [0, "M2", 1, 2, null],
  [0, "M3", 2, 4, null],
  [0, "M4", 2, 4, "Near kitchen pass"],
  [0, "M5", 2, 4, null],
  [0, "M6", 4, 6, "Round table"],
  [1, "P1", 1, 2, null],
  [1, "P2", 2, 4, "Heater available"],
  [1, "P3", 2, 4, null],
  [1, "P4", 4, 8, "Long communal table"],
  [2, "PD1", 6, 12, "Projector & private service"],
  [2, "PD2", 4, 8, null],
  [3, "B1", 1, 2, null],
  [3, "B2", 1, 2, null],
  [4, "BL1", 2, 2, "Corner, best view"],
  [4, "BL2", 2, 4, null],
  [4, "BL3", 2, 4, null],
  [4, "BL4", 4, 6, "Under the canopy"],
];

const customers = [
  { name: "Aarav Sharma", phone: "+91 98200 11001", email: "aarav.sharma@example.com", notes: "Prefers window seat" },
  { name: "Priya Nair", phone: "+91 98200 11002", email: "priya.nair@example.com", notes: "Nut allergy" },
  { name: "Rohan Mehta", phone: "+91 98200 11003", email: null, notes: null },
  { name: "Sneha Kulkarni", phone: "+91 98200 11004", email: "sneha.k@example.com", notes: "Regular — Friday dinners" },
  { name: "Vikram Iyer", phone: "+91 98200 11005", email: "vikram.iyer@example.com", notes: null },
  { name: "Ananya Deshpande", phone: "+91 98200 11006", email: null, notes: "Vegetarian" },
  { name: "Karan Patel", phone: "+91 98200 11007", email: "karan.patel@example.com", notes: null },
  { name: "Meera Joshi", phone: "+91 98200 11008", email: "meera.joshi@example.com", notes: "Needs wheelchair access" },
  { name: "Arjun Reddy", phone: "+91 98200 11009", email: null, notes: null },
  { name: "Isha Banerjee", phone: "+91 98200 11010", email: "isha.b@example.com", notes: null },
  { name: "Neha Gupta", phone: "+91 98200 11011", email: null, notes: null },
  { name: "Siddharth Rao", phone: "+91 98200 11012", email: "sid.rao@example.com", notes: "Corporate account" },
  { name: "Fatima Shaikh", phone: "+91 98200 11013", email: null, notes: null },
  { name: "Daniel Fernandes", phone: "+91 98200 11014", email: "daniel.f@example.com", notes: null },
];

type SeedReservation = {
  customer: number; // index into customers
  table: string | null; // table number, resolved to id below
  party: number;
  startsAt: Date;
  minutes: number;
  status: "pending" | "confirmed" | "seated" | "completed" | "cancelled" | "no_show";
  source: "phone" | "online" | "walk_in";
  requests?: string;
};

const reservations: SeedReservation[] = [
  // Yesterday — history
  { customer: 0, table: "M1", party: 2, startsAt: onDay(-1, 19, 0), minutes: 90, status: "completed", source: "online" },
  { customer: 3, table: "M6", party: 5, startsAt: onDay(-1, 20, 0), minutes: 120, status: "completed", source: "phone", requests: "Birthday cake at dessert" },
  { customer: 8, table: "P2", party: 3, startsAt: onDay(-1, 20, 30), minutes: 90, status: "no_show", source: "phone" },
  { customer: 10, table: null, party: 2, startsAt: onDay(-1, 21, 0), minutes: 90, status: "cancelled", source: "online" },
  // Today — already finished
  { customer: 4, table: "M3", party: 4, startsAt: at(-180), minutes: 90, status: "completed", source: "online" },
  { customer: 13, table: "B1", party: 1, startsAt: at(-150), minutes: 60, status: "completed", source: "walk_in" },
  // Today — currently seated (tables become occupied)
  { customer: 1, table: "M2", party: 2, startsAt: at(-45), minutes: 90, status: "seated", source: "online", requests: "Nut allergy — inform kitchen" },
  { customer: 6, table: "P4", party: 6, startsAt: at(-30), minutes: 120, status: "seated", source: "phone" },
  { customer: 11, table: "PD1", party: 10, startsAt: at(-60), minutes: 150, status: "seated", source: "phone", requests: "Corporate dinner, set menu" },
  // Today — upcoming
  { customer: 3, table: "M4", party: 4, startsAt: at(30), minutes: 90, status: "confirmed", source: "phone" },
  { customer: 7, table: "M1", party: 2, startsAt: at(45), minutes: 90, status: "confirmed", source: "online", requests: "Wheelchair access" },
  { customer: 5, table: "P3", party: 3, startsAt: at(75), minutes: 90, status: "pending", source: "online", requests: "Vegetarian options" },
  { customer: 9, table: null, party: 2, startsAt: at(120), minutes: 90, status: "pending", source: "online" },
  { customer: 12, table: "M6", party: 6, startsAt: at(150), minutes: 120, status: "confirmed", source: "phone", requests: "Anniversary" },
  { customer: 2, table: null, party: 4, startsAt: at(90), minutes: 90, status: "cancelled", source: "phone" },
  // Tomorrow
  { customer: 0, table: "M1", party: 2, startsAt: onDay(1, 19, 30), minutes: 90, status: "confirmed", source: "online" },
  { customer: 4, table: "PD2", party: 8, startsAt: onDay(1, 20, 0), minutes: 150, status: "confirmed", source: "phone", requests: "Farewell party" },
  { customer: 9, table: "P2", party: 4, startsAt: onDay(1, 13, 0), minutes: 90, status: "pending", source: "online" },
  { customer: 13, table: null, party: 2, startsAt: onDay(1, 21, 0), minutes: 90, status: "pending", source: "phone" },
];

// [customer index, party, preferred area index | null, quoted wait, minutes ago, notes]
const waitlist: [number, number, number | null, number, number, string | null][] = [
  [2, 4, 0, 25, 20, null],
  [8, 2, 1, 15, 10, "Happy to sit at the bar"],
  [10, 3, null, 20, 5, "High chair needed"],
];

async function main() {
  const client = new Client(dbConfigFromEnv());
  await client.connect();
  try {
    const { rows } = await client.query<{ count: number }>("SELECT COUNT(*)::int AS count FROM dining_areas");
    if (rows[0].count > 0 && !fresh) {
      console.log("Database already has data. Skipping seed (use `npm run db:seed:fresh` to wipe and re-seed).");
      return;
    }

    await client.query("BEGIN");
    if (fresh) {
      await client.query(
        "TRUNCATE waitlist_entries, reservations, customers, restaurant_tables, dining_areas, users RESTART IDENTITY CASCADE",
      );
      console.log("Cleared existing data.");
    }

    const areaIds: number[] = [];
    for (const a of areas) {
      const r = await client.query<{ id: number }>(
        "INSERT INTO dining_areas (name, description, sort_order, booking_fee, image_path) VALUES ($1, $2, $3, $4, $5) RETURNING id",
        [a.name, a.description, a.sort, a.fee, a.image],
      );
      areaIds.push(r.rows[0].id);
    }

    const tableIds = new Map<string, number>();
    for (const [areaIdx, number, min, max, notes] of tables) {
      const r = await client.query<{ id: number }>(
        `INSERT INTO restaurant_tables (area_id, table_number, min_capacity, max_capacity, notes)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [areaIds[areaIdx], number, min, max, notes],
      );
      tableIds.set(number, r.rows[0].id);
    }

    const customerIds: number[] = [];
    for (const c of customers) {
      const r = await client.query<{ id: number }>(
        "INSERT INTO customers (full_name, phone, email, notes) VALUES ($1, $2, $3, $4) RETURNING id",
        [c.name, c.phone.replace(/\s/g, ""), c.email, c.notes],
      );
      customerIds.push(r.rows[0].id);
    }

    for (const res of reservations) {
      const endsAt = addMinutes(res.startsAt, res.minutes);
      const tableId = res.table ? tableIds.get(res.table) : null;
      if (res.table && !tableId) throw new Error(`Unknown table ${res.table}`);
      await client.query(
        `INSERT INTO reservations
           (customer_id, table_id, party_size, starts_at, ends_at, status, source, special_requests,
            seated_at, completed_at, cancelled_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          customerIds[res.customer],
          tableId,
          res.party,
          res.startsAt,
          endsAt,
          res.status,
          res.source,
          res.requests ?? null,
          res.status === "seated" || res.status === "completed" ? res.startsAt : null,
          res.status === "completed" ? endsAt : null,
          res.status === "cancelled" ? addMinutes(res.startsAt, -240) : null,
        ],
      );
    }

    // Booked (not walk-in) reservations carry their area's fixed booking amount.
    await client.query(
      `UPDATE reservations r SET booking_fee = a.booking_fee
         FROM restaurant_tables t JOIN dining_areas a ON a.id = t.area_id
        WHERE t.id = r.table_id AND r.source <> 'walk_in'`,
    );

    // Payment of the booking amount: online guests paid by UPI (finished ones checked by staff,
    // upcoming ones waiting for a check); phone bookings pay at the restaurant.
    await client.query(
      `UPDATE reservations SET
         payment_status = CASE
           WHEN booking_fee = 0 THEN 'not_required'
           WHEN source = 'online' AND status IN ('completed', 'seated') THEN 'verified'
           WHEN source = 'online' THEN 'submitted'
           ELSE 'due' END::payment_status,
         payment_ref = CASE WHEN source = 'online' AND booking_fee > 0 THEN (400000000000 + id * 7919)::text END,
         paid_at = CASE WHEN source = 'online' AND booking_fee > 0 AND status IN ('completed', 'seated') THEN starts_at - INTERVAL '1 day' END`,
    );

    // Tables with a seated party are occupied; show one being cleaned and one out of service.
    await client.query(
      `UPDATE restaurant_tables SET status = 'occupied'
       WHERE id IN (SELECT table_id FROM reservations WHERE status = 'seated')`,
    );
    await client.query("UPDATE restaurant_tables SET status = 'cleaning' WHERE id = $1", [tableIds.get("M3")]);
    await client.query(
      "UPDATE restaurant_tables SET status = 'out_of_service', notes = 'Wobbly leg — repair scheduled' WHERE id = $1",
      [tableIds.get("B2")],
    );

    for (const [cIdx, party, areaIdx, quoted, minutesAgo, notes] of waitlist) {
      await client.query(
        `INSERT INTO waitlist_entries (customer_id, party_size, preferred_area_id, quoted_wait_minutes, notes, created_at)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [customerIds[cIdx], party, areaIdx === null ? null : areaIds[areaIdx], quoted, notes, addMinutes(now, -minutesAgo)],
      );
    }

    const managerEmail = (process.env.SEED_MANAGER_EMAIL ?? "manager@tableflow.test").toLowerCase();
    const managerPassword = process.env.SEED_MANAGER_PASSWORD ?? "Welcome@123";
    // Demo logins, one per role. The guest login is linked to Priya Nair's customer record.
    const demoHash = hashPassword(managerPassword);
    await client.query(
      `INSERT INTO users (full_name, email, password_hash, role, customer_id) VALUES
         ($1, $2, $3, 'manager', NULL),
         ('Rahul Desai', 'host@tableflow.test', $3, 'host', NULL),
         ('Priya Nair', 'guest@tableflow.test', $3, 'customer', $4)`,
      ["Anita Kapoor", managerEmail, demoHash, customerIds[1]],
    );

    await client.query("COMMIT");
    console.log(
      `Seeded ${areas.length} areas, ${tables.length} tables, ${customers.length} customers, ` +
        `${reservations.length} reservations, ${waitlist.length} waitlist entries, 3 demo logins (manager, host, guest).`,
    );
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    throw err;
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
