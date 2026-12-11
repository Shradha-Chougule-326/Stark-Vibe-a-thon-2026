import { z } from "zod";
import { RESERVATION_SOURCES, TABLE_STATUSES } from "./types";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null));

const id = z.coerce.number().int().positive();

export const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9\s-]{6,18}$/, "Please enter a valid phone number, e.g. +91 98200 11001")
  // One canonical form so the same guest is always matched: "+91 98200-11001" -> "+919820011001"
  .transform((v) => v.replace(/[\s-]/g, ""));

export const customerInputSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter the name").max(120),
  phone: phoneSchema,
  email: z
    .union([z.literal(""), z.email("Please enter a valid email, e.g. name@example.com").max(160)])
    .optional()
    .nullable()
    .transform((v) => (v ? v : null)),
  notes: optionalText(1000),
});
export type CustomerInput = z.infer<typeof customerInputSchema>;

export const areaInputSchema = z.object({
  name: z.string().trim().min(2, "Please enter the name").max(80),
  description: optionalText(500),
  sortOrder: z.coerce.number({ error: "Please enter a number" }).int("Please use a whole number").min(0, "Use 0 or more").max(999, "Use 999 or less").default(0),
  isActive: z.boolean().default(true),
  /** Fixed amount (₹) charged per booking in this area. */
  imagePath: z
    .string()
    .regex(/^\/images\/[a-z0-9/-]+\.(jpg|png|webp)$/, "Please choose one of the photos")
    .optional()
    .nullable()
    .transform((v) => v || null),
  bookingFee: z.coerce.number({ error: "Please enter an amount" }).min(0, "The amount can't be negative").max(100000, "Please enter ₹1,00,000 or less").default(0),
});

export const tableInputSchema = z
  .object({
    areaId: z.coerce.number({ error: "Please choose an area" }).int().positive("Please choose an area"),
    tableNumber: z
      .string()
      .trim()
      .min(1, "Please enter a table number")
      .max(20)
      .regex(/^[A-Za-z0-9-]+$/, "Use only letters, numbers or a dash, e.g. M7"),
    minCapacity: z.coerce.number({ error: "Please enter a number" }).int("Please use a whole number").min(1, "At least 1 seat").max(50, "50 seats at most"),
    maxCapacity: z.coerce.number({ error: "Please enter a number" }).int("Please use a whole number").min(1, "At least 1 seat").max(50, "50 seats at most"),
    isActive: z.boolean().default(true),
    notes: optionalText(500),
  })
  .refine((t) => t.maxCapacity >= t.minCapacity, {
    path: ["maxCapacity"],
    message: "Most seats can't be less than fewest seats",
  });

export const tableStatusUpdateSchema = z.object({
  status: z.enum(TABLE_STATUSES).exclude(["occupied"], {
    error: "To mark a table as in use, seat a guest there.",
  }),
});

export const reservationInputSchema = z.object({
  customer: customerInputSchema,
  tableId: id.optional().nullable(),
  partySize: z.coerce.number({ error: "Please enter the number of people" }).int("Please use a whole number").min(1, "Please enter at least 1 person").max(50, "We can take at most 50 people in one booking"),
  startsAt: z.iso.datetime({ offset: true, error: "Please choose a date and time" }),
  durationMinutes: z.coerce.number().int().min(30, "At least 30 minutes").max(360, "6 hours at most").default(90),
  source: z.enum(RESERVATION_SOURCES).default("phone"),
  specialRequests: optionalText(1000),
  status: z.enum(["pending", "confirmed"]).default("confirmed"),
  /** Walk-in: create and seat at `tableId` immediately (create only). */
  seatNow: z.boolean().default(false),
});
export type ReservationInput = z.infer<typeof reservationInputSchema>;

export const reservationActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("confirm") }),
  z.object({ action: z.literal("seat"), tableId: id.optional() }),
  z.object({ action: z.literal("complete") }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("no_show") }),
  z.object({ action: z.literal("mark_paid") }),
]);
export type ReservationAction = z.infer<typeof reservationActionSchema>["action"];

export const waitlistInputSchema = z.object({
  customer: customerInputSchema,
  partySize: z.coerce.number({ error: "Please enter the number of people" }).int("Please use a whole number").min(1, "Please enter at least 1 person").max(50, "We can take at most 50 people in one booking"),
  preferredAreaId: id.optional().nullable(),
  quotedWaitMinutes: z.coerce.number({ error: "Please enter minutes" }).int("Please use whole minutes").min(0, "Use 0 or more").max(240, "4 hours (240 minutes) at most").default(15),
  notes: optionalText(500),
});

export const waitlistActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("notify") }),
  z.object({ action: z.literal("cancel") }),
  z.object({ action: z.literal("seat"), tableId: id.optional(), durationMinutes: z.coerce.number().int().min(30).max(360).default(90) }),
]);

export const availabilityQuerySchema = z.object({
  startsAt: z.iso.datetime({ offset: true }),
  durationMinutes: z.coerce.number().int().min(30).max(360).default(90),
  partySize: z.coerce.number().int().min(1).max(50),
  excludeReservationId: id.optional(),
  /** When true, also require the table to be free right now (status available). */
  seatNow: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const dateRangeQuerySchema = z.object({
  from: z.iso.datetime({ offset: true }),
  to: z.iso.datetime({ offset: true }),
});

/** UPI transaction reference (UTR) shown in the guest's payment app after paying. */
export const upiRefSchema = z
  .string({ error: "Please enter the UPI reference number" })
  .trim()
  .transform((v) => v.replace(/\s/g, ""))
  .pipe(z.string().regex(/^\d{12}$/, "Enter the 12-digit UPI reference number (UTR) from your payment app"));

export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters")
  .max(72, "Use 72 characters or fewer")
  .regex(/[A-Za-z]/, "Include at least one letter")
  .regex(/[0-9]/, "Include at least one number");

const emailField = z.string().trim().toLowerCase().pipe(z.email("Please enter a valid email, e.g. name@example.com"));

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Please enter your email address")),
  password: z.string().min(1, "Please enter your password"),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter your name").max(120),
  email: emailField,
  phone: phoneSchema,
  password: passwordSchema,
});

export const staffCreateSchema = z.object({
  fullName: z.string().trim().min(2, "Please enter the name").max(120),
  email: emailField,
  role: z.enum(["manager", "host"]),
  password: passwordSchema,
});
