-- 004_users_role_check.sql
-- Separate file: a new enum value can only be used after the transaction that added it commits.
-- Customers must be linked to a customer record; staff must not be.
ALTER TABLE users ADD CONSTRAINT users_customer_link_check
  CHECK ((role = 'customer') = (customer_id IS NOT NULL));
CREATE INDEX users_role_idx ON users (role);
