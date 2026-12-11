-- 003_users_and_roles.sql
-- One login table for everyone. Roles:
--   manager  – full access incl. restaurant setup and staff accounts
--   host     – front desk: today's service, bookings, guests (no setup, no deletes)
--   customer – books tables and sees only their own bookings
-- A customer login is linked 1:1 to a row in `customers` (by id).

ALTER TABLE staff_users RENAME TO users;
ALTER TABLE users RENAME CONSTRAINT staff_users_email_unique TO users_email_unique;
ALTER TRIGGER staff_users_updated_at ON users RENAME TO users_updated_at;
ALTER SEQUENCE staff_users_id_seq RENAME TO users_id_seq;
ALTER INDEX staff_users_pkey RENAME TO users_pkey;

ALTER TYPE staff_role RENAME TO user_role;
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'customer';

ALTER TABLE users ADD COLUMN customer_id INTEGER REFERENCES customers (id) ON DELETE RESTRICT;
ALTER TABLE users ADD CONSTRAINT users_customer_unique UNIQUE (customer_id);
