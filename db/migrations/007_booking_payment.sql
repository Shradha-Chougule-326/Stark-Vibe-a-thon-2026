-- 007_booking_payment.sql
-- Advance payment of the booking amount (UPI QR). It is deducted from the guest's final bill.
--   not_required – no booking amount (walk-ins, free areas)
--   due          – amount to be paid at the restaurant (e.g. phone bookings)
--   submitted    – guest paid by UPI and gave the reference; staff still need to check it
--   verified     – staff confirmed the money arrived
CREATE TYPE payment_status AS ENUM ('not_required', 'due', 'submitted', 'verified');

ALTER TABLE reservations
  ADD COLUMN payment_status payment_status NOT NULL DEFAULT 'not_required',
  ADD COLUMN payment_ref VARCHAR(40),
  ADD COLUMN paid_at TIMESTAMPTZ,
  ADD CONSTRAINT reservations_payment_ref_check CHECK (payment_status <> 'submitted' OR payment_ref IS NOT NULL);

-- Existing bookings: anything with an amount is due.
UPDATE reservations SET payment_status = 'due' WHERE booking_fee > 0;
