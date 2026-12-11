// Date helpers. All conversions use the browser's local time zone; the API receives ISO strings.

const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" for a local date (value for <input type="date">). */
export function toDateInput(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "HH:mm" for a local time (value for <input type="time">). */
export function toTimeInput(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Local midnight of a "YYYY-MM-DD" string. */
export function parseDateInput(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** ISO range [start of day, start of next day) for a "YYYY-MM-DD" local date. */
export function dayRange(value: string): { from: string; to: string } {
  const start = parseDateInput(value);
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { from: start.toISOString(), to: end.toISOString() };
}

export function addDays(value: string, days: number): string {
  const d = parseDateInput(value);
  d.setDate(d.getDate() + days);
  return toDateInput(d);
}

/** Combine local date + time inputs into an ISO string, or null if invalid. */
export function combineDateTime(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) return null;
  const [h, min] = time.split(":").map(Number);
  const d = parseDateInput(date);
  d.setHours(h, min, 0, 0);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Next quarter hour from now, e.g. 18:07 -> 18:15. */
export function nextQuarterHour(from = new Date()): Date {
  const d = new Date(from);
  d.setSeconds(0, 0);
  d.setMinutes(Math.ceil((d.getMinutes() + 1) / 15) * 15);
  return d;
}

const timeFmt = new Intl.DateTimeFormat(undefined, { hour: "numeric", minute: "2-digit" });
const dayFmt = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short" });
const longDayFmt = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long", year: "numeric" });

export const formatTime = (iso: string) => timeFmt.format(new Date(iso));
export const formatDay = (iso: string) => dayFmt.format(new Date(iso));
export const formatDateTime = (iso: string) => `${formatDay(iso)}, ${formatTime(iso)}`;
export const formatLongDate = (value: string) => longDayFmt.format(parseDateInput(value));

export function minutesBetween(fromIso: string, to: Date): number {
  return Math.floor((to.getTime() - new Date(fromIso).getTime()) / 60_000);
}

/** "45 min" / "1 h 20 min" */
export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

export function durationMinutes(startIso: string, endIso: string): number {
  return Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60_000);
}

export function isSameDay(iso: string, nowMs: number): boolean {
  return toDateInput(new Date(iso)) === toDateInput(new Date(nowMs));
}
