/**
 * Role-based access control: the single source of truth for who may do what.
 * Used by the proxy (pages), every API handler (data) and the menus (UI).
 */
export const ROLES = ["manager", "host", "customer"] as const;
export type Role = (typeof ROLES)[number];

export type Permission =
  | "service.run" // Today screen: tables, arrivals, waiting list
  | "bookings.manage" // create / change / seat / cancel any booking
  | "guests.view"
  | "guests.edit"
  | "guests.delete"
  | "setup.manage" // areas and tables
  | "users.manage" // staff accounts
  | "account.own"; // a guest's own bookings

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  manager: ["service.run", "bookings.manage", "guests.view", "guests.edit", "guests.delete", "setup.manage", "users.manage"],
  host: ["service.run", "bookings.manage", "guests.view", "guests.edit"],
  customer: ["account.own"],
};

export const ROLE_LABEL: Record<Role, string> = { manager: "Manager", host: "Front desk", customer: "Guest" };

export function can(role: Role | null | undefined, permission: Permission): boolean {
  return !!role && ROLE_PERMISSIONS[role].includes(permission);
}

export const isStaff = (role: Role | null | undefined) => role === "manager" || role === "host";

/** Where each role lands after signing in. */
export const homeFor = (role: Role) => (role === "customer" ? "/account" : "/manage");

/** Protected pages, most specific first. */
const PAGE_RULES: { prefix: string; permission: Permission }[] = [
  { prefix: "/manage/setup", permission: "setup.manage" },
  { prefix: "/manage/team", permission: "users.manage" },
  { prefix: "/manage/guests", permission: "guests.view" },
  { prefix: "/manage/bookings", permission: "bookings.manage" },
  { prefix: "/manage", permission: "service.run" },
  { prefix: "/account", permission: "account.own" },
];

/** The permission a page needs, or null if it is public. */
export function permissionForPath(pathname: string): Permission | null {
  return PAGE_RULES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`))?.permission ?? null;
}
