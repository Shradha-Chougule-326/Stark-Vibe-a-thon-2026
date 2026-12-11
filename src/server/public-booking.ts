import { z } from "zod";
import { RESTAURANT } from "@/lib/restaurant-config";
import { customerInputSchema, phoneSchema } from "@/lib/validation";

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Please choose a date")
  .refine((v) => {
    const [y, m, d] = v.split("-").map(Number);
    const day = new Date(y, m - 1, d);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const last = new Date(today);
    last.setDate(last.getDate() + RESTAURANT.bookAheadDays);
    return day >= today && day <= last;
  }, `Please choose a date between today and the next ${RESTAURANT.bookAheadDays} days`);

const partySchema = z.coerce
  .number()
  .int()
  .min(1, "Please choose at least 1 person")
  .max(RESTAURANT.maxOnlinePartySize, `For more than ${RESTAURANT.maxOnlinePartySize} people, please call us on ${RESTAURANT.phone}`);

const areaIdSchema = z.coerce.number({ error: "Please choose where you would like to sit" }).int().positive("Please choose where you would like to sit");

export const areasQuerySchema = z.object({ date: dateSchema, partySize: partySchema });
export const availabilitySchema = z.object({ date: dateSchema, partySize: partySchema, areaId: areaIdSchema });

export const guestBookingSchema = z.object({
  // Guests can't write staff notes about themselves. Not needed when signed in as a guest.
  customer: customerInputSchema.omit({ notes: true }).transform((c) => ({ ...c, notes: null })).optional(),
  partySize: partySchema,
  areaId: areaIdSchema,
  /** UPI reference, required when the area has a booking amount (checked in the route). */
  paymentRef: z.string().optional().nullable(),
  startsAt: z.iso.datetime({ offset: true, error: "Please choose a time" }),
  specialRequests: z
    .string()
    .trim()
    .max(500)
    .optional()
    .nullable()
    .transform((v) => v || null),
});

export const lookupSchema = z.object({
  phone: phoneSchema,
  reference: z.coerce.number({ error: "Please enter your booking number" }).int().positive("Please enter your booking number"),
});

/** What a guest may see about their own booking (no internal ids beyond the reference). */
export const GUEST_BOOKING_SELECT = `
  SELECT r.id AS reference, c.full_name AS "name", r.party_size AS "partySize", r.starts_at AS "startsAt",
         r.status, r.special_requests AS "specialRequests", a.name AS "areaName",
         r.booking_fee::float8 AS "bookingFee", r.payment_status AS "paymentStatus", r.payment_ref AS "paymentRef"
    FROM reservations r
    JOIN customers c ON c.id = r.customer_id
    LEFT JOIN restaurant_tables t ON t.id = r.table_id
    LEFT JOIN dining_areas a ON a.id = t.area_id`;
