-- 005_area_booking_fee.sql
-- A fixed booking amount per seating area (e.g. Balcony ₹300), set by managers.
-- Each reservation stores the amount at the time of booking, so later price changes
-- never alter existing bookings.

ALTER TABLE dining_areas
  ADD COLUMN booking_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD CONSTRAINT dining_areas_booking_fee_check CHECK (booking_fee >= 0 AND booking_fee <= 100000);

ALTER TABLE reservations
  ADD COLUMN booking_fee NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD CONSTRAINT reservations_booking_fee_check CHECK (booking_fee >= 0);
