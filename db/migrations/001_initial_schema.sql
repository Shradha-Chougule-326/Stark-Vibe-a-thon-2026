-- 001_initial_schema.sql
-- Restaurant reservations & seating management schema.
-- Every table uses a surrogate integer `id` primary key; relations reference ids, never names.

-- Needed so the exclusion constraint below can combine "=" on an integer with "&&" on a range.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- ---------------------------------------------------------------------------
-- Enumerations
-- ---------------------------------------------------------------------------
CREATE TYPE table_status AS ENUM ('available', 'occupied', 'cleaning', 'out_of_service');
CREATE TYPE reservation_status AS ENUM ('pending', 'confirmed', 'seated', 'completed', 'cancelled', 'no_show');
CREATE TYPE reservation_source AS ENUM ('phone', 'online', 'walk_in');
CREATE TYPE waitlist_status AS ENUM ('waiting', 'notified', 'seated', 'cancelled');

-- ---------------------------------------------------------------------------
-- dining_areas: physical sections of the restaurant (Main Hall, Patio, ...)
-- ---------------------------------------------------------------------------
CREATE TABLE dining_areas (
  id           SERIAL PRIMARY KEY,
  name         VARCHAR(80)  NOT NULL,
  description  TEXT,
  sort_order   INTEGER      NOT NULL DEFAULT 0,
  is_active    BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT dining_areas_name_unique UNIQUE (name)
);

-- ---------------------------------------------------------------------------
-- restaurant_tables: each physical table, belongs to one dining area
-- ---------------------------------------------------------------------------
CREATE TABLE restaurant_tables (
  id            SERIAL PRIMARY KEY,
  area_id       INTEGER      NOT NULL REFERENCES dining_areas (id) ON DELETE RESTRICT,
  table_number  VARCHAR(20)  NOT NULL,
  min_capacity  SMALLINT     NOT NULL DEFAULT 1,
  max_capacity  SMALLINT     NOT NULL,
  status        table_status NOT NULL DEFAULT 'available',
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  notes         TEXT,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT restaurant_tables_number_unique UNIQUE (table_number),
  CONSTRAINT restaurant_tables_capacity_check CHECK (min_capacity >= 1 AND max_capacity >= min_capacity AND max_capacity <= 50)
);
CREATE INDEX restaurant_tables_area_idx ON restaurant_tables (area_id);

-- ---------------------------------------------------------------------------
-- customers: guests, identified by a unique phone number
-- ---------------------------------------------------------------------------
CREATE TABLE customers (
  id          SERIAL PRIMARY KEY,
  full_name   VARCHAR(120) NOT NULL,
  phone       VARCHAR(20)  NOT NULL,
  email       VARCHAR(160),
  notes       TEXT,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT customers_phone_unique UNIQUE (phone)
);
CREATE INDEX customers_name_idx ON customers (LOWER(full_name));

-- ---------------------------------------------------------------------------
-- reservations: a booking for a customer, optionally assigned to a table
-- ---------------------------------------------------------------------------
CREATE TABLE reservations (
  id                SERIAL PRIMARY KEY,
  customer_id       INTEGER            NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
  table_id          INTEGER            REFERENCES restaurant_tables (id) ON DELETE RESTRICT,
  party_size        SMALLINT           NOT NULL,
  starts_at         TIMESTAMPTZ        NOT NULL,
  ends_at           TIMESTAMPTZ        NOT NULL,
  status            reservation_status NOT NULL DEFAULT 'pending',
  source            reservation_source NOT NULL DEFAULT 'phone',
  special_requests  TEXT,
  seated_at         TIMESTAMPTZ,
  completed_at      TIMESTAMPTZ,
  cancelled_at      TIMESTAMPTZ,
  created_at        TIMESTAMPTZ        NOT NULL DEFAULT NOW(),
  updated_at        TIMESTAMPTZ        NOT NULL DEFAULT NOW(),
  CONSTRAINT reservations_party_size_check CHECK (party_size BETWEEN 1 AND 50),
  CONSTRAINT reservations_time_check CHECK (ends_at > starts_at),
  CONSTRAINT reservations_seated_requires_table CHECK (status <> 'seated' OR table_id IS NOT NULL),
  -- A table can never hold two active (pending/confirmed/seated) reservations whose time ranges overlap.
  CONSTRAINT reservations_no_double_booking EXCLUDE USING gist (
    table_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (table_id IS NOT NULL AND status IN ('pending', 'confirmed', 'seated'))
);
CREATE INDEX reservations_starts_at_idx ON reservations (starts_at);
CREATE INDEX reservations_customer_idx ON reservations (customer_id);
CREATE INDEX reservations_table_idx ON reservations (table_id);
CREATE INDEX reservations_status_idx ON reservations (status);

-- ---------------------------------------------------------------------------
-- waitlist_entries: walk-in parties waiting for a table
-- ---------------------------------------------------------------------------
CREATE TABLE waitlist_entries (
  id                   SERIAL PRIMARY KEY,
  customer_id          INTEGER         NOT NULL REFERENCES customers (id) ON DELETE RESTRICT,
  party_size           SMALLINT        NOT NULL,
  preferred_area_id    INTEGER         REFERENCES dining_areas (id) ON DELETE SET NULL,
  quoted_wait_minutes  SMALLINT        NOT NULL DEFAULT 15,
  status               waitlist_status NOT NULL DEFAULT 'waiting',
  notes                TEXT,
  reservation_id       INTEGER         REFERENCES reservations (id) ON DELETE SET NULL,
  notified_at          TIMESTAMPTZ,
  seated_at            TIMESTAMPTZ,
  cancelled_at         TIMESTAMPTZ,
  created_at           TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  updated_at           TIMESTAMPTZ     NOT NULL DEFAULT NOW(),
  CONSTRAINT waitlist_party_size_check CHECK (party_size BETWEEN 1 AND 50),
  CONSTRAINT waitlist_quoted_wait_check CHECK (quoted_wait_minutes BETWEEN 0 AND 240),
  CONSTRAINT waitlist_reservation_unique UNIQUE (reservation_id)
);
CREATE INDEX waitlist_status_created_idx ON waitlist_entries (status, created_at);

-- ---------------------------------------------------------------------------
-- Keep updated_at current on every UPDATE
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER dining_areas_updated_at      BEFORE UPDATE ON dining_areas      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER restaurant_tables_updated_at BEFORE UPDATE ON restaurant_tables FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER customers_updated_at         BEFORE UPDATE ON customers         FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER reservations_updated_at      BEFORE UPDATE ON reservations      FOR EACH ROW EXECUTE FUNCTION set_updated_at();
CREATE TRIGGER waitlist_entries_updated_at  BEFORE UPDATE ON waitlist_entries  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
