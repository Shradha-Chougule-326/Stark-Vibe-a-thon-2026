# TableFlow: Table Bookings & Seating for Shradha

Guests book a table online in under a minute, and restaurant staff run bookings, seating and the walk-in waiting list from one screen.

**Stack:** Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · shadcn/ui · Lucide icons · Next.js API route handlers · PostgreSQL (`pg`) · Zod

## Roles, sign-in and permissions

Everyone signs in on one page, **`/login`** (hotel photo, show/hide password, one-click demo accounts), and lands on the home page for their role. Guests can also book **without** an account.

| | Manager | Front desk (host) | Guest (customer) | Not signed in |
| --- | :---: | :---: | :---: | :---: |
| Book a table (`/`), find a booking (`/my-booking`) | ✓ | ✓ | ✓ (details pre-filled) | ✓ |
| My bookings: list, book again, cancel own (`/account`) | | | ✓ | |
| Today workspace (`/manage`) | ✓ | ✓ | | |
| All bookings (`/manage/bookings`) | ✓ | ✓ | | |
| Guests: view and edit (`/manage/guests`) | ✓ | ✓ | | |
| Guests: delete | ✓ | | | |
| Tables & areas (`/manage/setup`) | ✓ | | | |
| Staff accounts: add, change role, switch off, reset password (`/manage/team`) | ✓ | | | |

**How it's enforced (three layers, one rule list, `src/lib/permissions.ts`):**
1. **Pages:** `src/proxy.ts`. Signed-out visitors are sent to `/login?next=…`. A signed-in user who opens a page their role can't use is sent to their own home page with a notice saying they don't have access.
2. **API:** every route is wrapped in `authorize("<permission>", handler)`, which answers 401 when signed out and 403 when the role isn't allowed. It also re-reads the account from the database on each request, so switching an account off or changing a role works **immediately**. Guest endpoints also check ownership (`customer_id` must match).
3. **Menus and buttons:** the sidebar and guest header are built from the same permissions (`/api/auth/me`), so nobody sees menus they can't use.

**Sessions:** HMAC-signed, httpOnly, SameSite=Lax cookie (12 h). Passwords use scrypt with a per-user salt. Sign-in uses one message for "unknown email" and "wrong password". Managers can't switch off or downgrade themselves, and there is always at least one active manager.

**Demo accounts** (password `Welcome@123`): `manager@tableflow.test`, `host@tableflow.test`, `guest@tableflow.test` (the guest is linked to Priya Nair's guest record). The login page shows one-click buttons for them when `SHOW_DEMO_LOGINS=true`. **Set it to false and change the passwords for real use.**

> Known limitation: guest sign-up links an existing guest record with the same phone number (so earlier bookings appear). Real use should verify the phone (SMS code) first.

### Guest flow
`/`: choose people → day → **seating area** (dropdown: Main Hall, Balcony, Patio, Private Dining, Bar Counter, each with its fixed booking amount; areas that are full or too small are shown greyed out with the reason) → time → name and phone (skipped when signed in) → **Confirm**. The best table *in that area* is assigned automatically, and the guest sees the booking number and amount.

### Booking amount
- Each seating area has a **fixed amount per booking** (demo: Bar Counter ₹100, Main Hall ₹200, Patio ₹250, Balcony ₹300, Private Dining ₹1,000). Managers change it under **Tables & areas → Edit area → Booking amount (₹)**.
- The amount is **saved with each booking** (`reservations.booking_fee`), so later price changes don't affect existing bookings. Walk-ins pay ₹0. A staff booking made without a table gets its amount when the guests are seated.
- **Scan to pay (UPI):** before confirming, the guest sees a UPI QR code for the exact amount (any UPI app). Phones also get a "Pay with UPI app" button. After paying they enter the **12-digit UPI reference (UTR)**, and the booking can't be confirmed without a valid one. The amount is **deducted from the final bill**.
- **Staff check:** there's no payment gateway, so the app can't see the bank. The booking shows **"Paid by UPI, to check"** with the UTR. After matching it in the bank app, staff press **Payment received**, and it becomes **Paid**. Phone bookings show **"To pay at restaurant"**, with Payment received in the ⋯ menu.
- **Setup:** set `UPI_ID` (and `UPI_PAYEE_NAME`) in `.env`. Without it, the QR uses `set-your-upi-id@example`, which cannot receive money, and a "Demo payment details" notice is shown.
- Payment fields: `reservations.payment_status` (`not_required` / `due` / `submitted` / `verified`), `payment_ref`, `paid_at`.

### Field-level validation
Every form checks each field as soon as you leave it, using the **same Zod rules as the API** (`src/lib/validation.ts`). Messages are plain ("Please enter a valid phone number, e.g. +91 98200 11001"). On submit, all problems show at once and the cursor moves to the first one. Server-side errors (e.g. "email already exists") appear under the right field too. The pieces are `useFormValidation` + `<FormValidation>` + `<FormField field="…">`.

### Look and feel
- **Logo and photos:** the Shradha logo (`src/components/app/logo.tsx`, also the browser-tab icon `src/app/icon.svg`). Each seating area has a photo, shown to guests when choosing where to sit; managers can change it under Tables & areas. Photos are listed in `public/images/CREDITS.md`.
- **Staff screens:** a full-width navbar and footer, and a sidebar that opens and closes with the ☰ button (remembered per browser). The **Today** page has no inner scrollbars: numbers → alerts → Arriving next + Waiting list → all tables.

### Staff flow
`/manage` **Today**: numbers, alerts, live **Tables**, **Arriving next** and **Waiting list** on one screen.

**Fewer clicks:**
- **"Seat guests"** works in one click. It uses the booked table if it's free, otherwise the best free table, and says which table in the confirmation.
- **"Seat now"** on the waiting list also takes one click, preferring the guest's chosen area. "Seat at a table I choose" stays in the ⋯ menu.
- **Tables:** "Guests left" moves a table to *being cleaned*, and "Cleaning done" makes it free again.

**Built-in rules:**
- **No double booking.** A PostgreSQL exclusion constraint makes it impossible for one table to hold overlapping active bookings, even when two guests book at the same moment.
- **Right-sized tables.** A group never goes to a table with too few seats, and the smallest suitable table is chosen first.
- **Opening hours and slots.** These are set in `src/lib/restaurant-config.ts`: 12:00–22:00 slots every 30 min, tables held 90 min, bookable up to 60 days ahead, groups of 10 or fewer online.
- **Returning guests.** Guests are recognised by phone number.

## Getting started

Requirements: Node.js ≥ 20.9 and a running PostgreSQL server.

```bash
npm install
cp .env.example .env        # then fill in DB_PASSWORD etc.
npm run db:setup            # create database → run migrations → seed demo data
npm run dev                 # http://localhost:3000
```

- Guest site: http://localhost:3000, sign-in: http://localhost:3000/login
- `.env` needs `SESSION_SECRET` (a long random string that signs login cookies). `SEED_MANAGER_EMAIL` / `SEED_MANAGER_PASSWORD` set the demo password, and `SHOW_DEMO_LOGINS` shows the one-click demo buttons.
- Hotel name, restaurant name, opening hours and booking rules are in `src/lib/restaurant-config.ts`. The hotel is "Shradha", and its restaurant "The Saffron Room" is a demo name.
- Photos in `public/images/` are from Unsplash (free licence), see `public/images/CREDITS.md`.

| Script | Purpose |
| --- | --- |
| `npm run db:create` | Create the `DB_NAME` database if it doesn't exist |
| `npm run db:migrate` | Apply new SQL files in `db/migrations/` (tracked in `schema_migrations`) |
| `npm run db:seed` | Load demo data, **only if the database is empty** |
| `npm run db:seed:fresh` | **Delete all app data** and load the demo data again |
| `npm run lint` / `npm run typecheck` / `npm run build` | Quality checks |

Demo booking times are set relative to when you run the seeder, so the screens always show a live service. Run `db:seed:fresh` again the next day.

## Database design

Every table has an integer `id` primary key, and relations always reference ids, never names. Full DDL: [`db/migrations/001_initial_schema.sql`](db/migrations/001_initial_schema.sql).

```
dining_areas 1 ──< restaurant_tables 1 ──< reservations >── 1 customers
      │                                        │                 │
      └──────< waitlist_entries >──────────────┘ (reservation_id, set when seated)
                        └──────────────────────────────────────── 1 customers
```

| Table | Key columns | Notes |
| --- | --- | --- |
| `dining_areas` | `id`, `name` (unique), `sort_order`, `is_active`, `booking_fee` (₹, fixed per booking) | Main Hall, Patio… |
| `restaurant_tables` | `id`, `area_id → dining_areas.id`, `table_number` (unique), `min_capacity`, `max_capacity`, `status` | status: `available / occupied / cleaning / out_of_service` |
| `customers` | `id`, `full_name`, `phone` (unique, normalised), `email`, `notes` | |
| `reservations` | `id`, `customer_id → customers.id`, `table_id → restaurant_tables.id` (nullable), `party_size`, `starts_at`, `ends_at`, `status`, `source`, `booking_fee` (amount at booking time) | exclusion constraint on `(table_id, tstzrange(starts_at, ends_at))` for active statuses |
| `users` | `id`, `full_name`, `email` (unique), `password_hash` (scrypt), `role` (`manager` / `host` / `customer`), `is_active`, `customer_id → customers.id` (unique, only for guests, enforced by a CHECK) | all logins |
| `waitlist_entries` | `id`, `customer_id → customers.id`, `preferred_area_id → dining_areas.id`, `reservation_id → reservations.id`, `party_size`, `quoted_wait_minutes`, `status` | seating creates a walk-in reservation |

Enums: `table_status`, `reservation_status`, `reservation_source`, `waitlist_status`, `user_role`. Every table has `created_at` and `updated_at`, and a trigger keeps `updated_at` current.

## API (Next.js route handlers)

**Public (guests):** `GET /api/public/areas?date&partySize` (seating areas with amount and free times), `GET /api/public/availability?date&partySize&areaId`, `POST /api/public/bookings` (auto table), `GET /api/public/bookings?reference&phone`, `POST /api/public/bookings/:id/cancel`.

**Auth:** `POST /api/auth/login`, `POST /api/auth/register` (guests), `POST /api/auth/logout`, `GET /api/auth/me` (user + permissions).

**Signed-in guests:** `GET /api/me/bookings`, `POST /api/me/bookings/:id/cancel` (own bookings only). `POST /api/public/bookings` uses the account's details when signed in.

**Managers:** `GET/POST /api/users`, `PATCH /api/users/:id` (role, switch on/off, password).

**Staff:** everything below, each route guarded by its permission (see the table above).


| Method & path | Purpose |
| --- | --- |
| `GET/POST /api/areas`, `PUT/DELETE /api/areas/:id` | Seating areas |
| `GET/POST /api/tables`, `PUT/DELETE /api/tables/:id` | Tables |
| `PATCH /api/tables/:id/status` | Cleaning done / not in use / back in use |
| `GET /api/tables/available?startsAt&partySize&durationMinutes&seatNow` | Free tables for a time slot |
| `GET/POST /api/reservations`, `GET/PUT /api/reservations/:id` | Bookings (`POST` with `seatNow` seats a walk-in immediately) |
| `POST /api/reservations/:id/action` | `confirm`, `seat`, `complete`, `cancel`, `no_show` |
| `GET/POST /api/waitlist`, `POST /api/waitlist/:id` | Waiting list; actions `notify`, `seat`, `cancel` |
| `GET/POST /api/customers`, `GET/PUT/DELETE /api/customers/:id` | Guests (+ history) |
| `GET /api/floor`, `GET /api/dashboard?from&to` | Live floor plan and today's summary |

All input is validated with Zod (`src/lib/validation.ts`). Errors come back as `{ error, fieldErrors }` with plain-language messages.

## Project layout

```
db/migrations/        SQL schema
scripts/              db-create, migrate, seed
src/app/(guest)/      guest pages: booking, my booking
src/app/manage/       staff login + workspace pages
src/app/api/          route handlers (public/, auth/, staff)
src/proxy.ts          redirects signed-out staff pages to login
src/server/           SQL fragments and booking/seating rules
src/lib/              db pool, validation, types, API + date helpers
src/components/ui/    shadcn/ui primitives
src/components/app/   layout, badges, notices, empty/error states
src/components/features/  forms and dialogs
src/components/guest/ booking widget, my booking
src/components/views/ staff screens (Today, bookings, guests, setup, login)
```
