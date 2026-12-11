/**
 * Booking rules for guests. Times are the restaurant's local wall-clock times
 * (the server's time zone). Adjust to match your opening hours.
 */
/** Photos managers can pick for a seating area (files in /public/images/areas). */
export const AREA_IMAGES = [
  { path: "/images/areas/main-hall.jpg", label: "Elegant dining room" },
  { path: "/images/areas/balcony.jpg", label: "Balcony / terrace with a view" },
  { path: "/images/areas/patio.jpg", label: "Garden with plants" },
  { path: "/images/areas/private-dining.jpg", label: "Group dining" },
  { path: "/images/areas/bar-counter.jpg", label: "Bar counter" },
  { path: "/images/restaurant-interior.jpg", label: "Modern dining room" },
] as const;

export const RESTAURANT = {
  /** Hotel name shown across the app. */
  hotelName: "Shradha",
  name: "The Saffron Room",
  tagline: "Fine dining at Shradha",
  address: "Main Street, Pune",
  openingTime: "12:00", // first bookable slot
  lastBookingTime: "22:00", // last bookable slot
  slotMinutes: 30,
  /** How long a table is held for one booking. */
  diningMinutes: 90,
  /** Guests must book at least this many minutes ahead. */
  minNoticeMinutes: 30,
  /** How far ahead guests can book online. */
  bookAheadDays: 60,
  /** Bigger groups are asked to call. */
  maxOnlinePartySize: 10,
  phone: "+91 20 4000 1234",
  /** How the booking amount is handled. There is no online payment in this app. */
  bookingFeeNote: "You pay it by UPI when booking, and it is deducted from your final bill.",
} as const;
