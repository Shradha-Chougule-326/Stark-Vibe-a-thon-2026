// Shared domain types used by API routes and the UI.
// Dates travel over JSON as ISO-8601 strings.

export const TABLE_STATUSES = ["available", "occupied", "cleaning", "out_of_service"] as const;
export type TableStatus = (typeof TABLE_STATUSES)[number];

export const RESERVATION_STATUSES = ["pending", "confirmed", "seated", "completed", "cancelled", "no_show"] as const;
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number];

export const RESERVATION_SOURCES = ["phone", "online", "walk_in"] as const;
export type ReservationSource = (typeof RESERVATION_SOURCES)[number];

export const PAYMENT_STATUSES = ["not_required", "due", "submitted", "verified"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const WAITLIST_STATUSES = ["waiting", "notified", "seated", "cancelled"] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

/** Statuses that hold a table for their time slot. */
export const ACTIVE_RESERVATION_STATUSES: ReservationStatus[] = ["pending", "confirmed", "seated"];

export interface DiningArea {
  id: number;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  tableCount: number;
  /** Fixed booking amount (₹) for this area. */
  bookingFee: number;
  imagePath: string | null;
}

export interface RestaurantTable {
  id: number;
  areaId: number;
  areaName: string;
  tableNumber: string;
  minCapacity: number;
  maxCapacity: number;
  status: TableStatus;
  isActive: boolean;
  notes: string | null;
}

export interface Customer {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  notes: string | null;
  createdAt: string;
  totalVisits: number;
  noShows: number;
  lastVisitAt: string | null;
}

export interface Reservation {
  id: number;
  customerId: number;
  customerName: string;
  customerPhone: string;
  customerNotes: string | null;
  tableId: number | null;
  tableNumber: string | null;
  areaName: string | null;
  partySize: number;
  startsAt: string;
  endsAt: string;
  status: ReservationStatus;
  source: ReservationSource;
  specialRequests: string | null;
  /** Amount (₹) fixed at booking time. */
  bookingFee: number;
  paymentStatus: PaymentStatus;
  /** UPI transaction reference given by the guest. */
  paymentRef: string | null;
  seatedAt: string | null;
  completedAt: string | null;
  createdAt: string;
}

export interface WaitlistEntry {
  id: number;
  customerId: number;
  customerName: string;
  customerPhone: string;
  partySize: number;
  preferredAreaId: number | null;
  preferredAreaName: string | null;
  quotedWaitMinutes: number;
  status: WaitlistStatus;
  notes: string | null;
  notifiedAt: string | null;
  createdAt: string;
}

/** A table on the live floor plan, with its current and next booking. */
export interface FloorTable extends RestaurantTable {
  current: Pick<Reservation, "id" | "customerName" | "partySize" | "startsAt" | "endsAt" | "seatedAt"> | null;
  next: Pick<Reservation, "id" | "customerName" | "partySize" | "startsAt" | "status"> | null;
}

export interface DashboardStats {
  reservationsToday: number;
  coversToday: number;
  seatedNow: number;
  upcomingToday: number;
  noShowsToday: number;
  cancelledToday: number;
  tables: Record<TableStatus, number>;
  totalTables: number;
  waitlistCount: number;
  longestWaitMinutes: number;
  upcoming: Reservation[];
}

export interface ApiErrorBody {
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
}

export interface StaffUser {
  id: number;
  fullName: string;
  email: string;
  role: "manager" | "host";
  isActive: boolean;
  lastLoginAt: string | null;
}

/** The signed-in user, as returned by /api/auth/me. */
export interface CurrentUser {
  name: string;
  email: string;
  role: "manager" | "host" | "customer";
  home: string;
  permissions: string[];
}

/** A seating area as guests see it when booking. */
export interface PublicArea {
  id: number;
  name: string;
  description: string | null;
  /** Fixed booking amount (₹). */
  bookingFee: number;
  /** Bookable times left that day for this group size (0 = full). */
  freeTimes: number;
  /** Largest group one table here can seat. */
  maxGroup: number;
  imagePath: string | null;
}
