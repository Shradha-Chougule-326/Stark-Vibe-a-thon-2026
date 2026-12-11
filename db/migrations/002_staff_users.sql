-- 002_staff_users.sql
-- Management (staff) accounts. Guests (customers) book without an account and are
-- identified by phone in the existing `customers` table.

CREATE TYPE staff_role AS ENUM ('manager', 'host');

CREATE TABLE staff_users (
  id             SERIAL PRIMARY KEY,
  full_name      VARCHAR(120) NOT NULL,
  email          VARCHAR(160) NOT NULL,
  password_hash  VARCHAR(255) NOT NULL,   -- scrypt$<salt hex>$<hash hex>
  role           staff_role   NOT NULL DEFAULT 'host',
  is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
  last_login_at  TIMESTAMPTZ,
  created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  CONSTRAINT staff_users_email_unique UNIQUE (email)
);

CREATE TRIGGER staff_users_updated_at BEFORE UPDATE ON staff_users FOR EACH ROW EXECUTE FUNCTION set_updated_at();
