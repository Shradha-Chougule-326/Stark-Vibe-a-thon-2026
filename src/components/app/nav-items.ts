import { CalendarDays, LayoutDashboard, Settings2, ShieldCheck, Users, type LucideIcon } from "lucide-react";
import type { Permission } from "@/lib/permissions";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  permission: Permission;
}

/** Management menu, grouped. Items the signed-in role can't use are not shown. */
export const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Service",
    items: [
      { href: "/manage", label: "Today", icon: LayoutDashboard, permission: "service.run" },
      { href: "/manage/bookings", label: "All bookings", icon: CalendarDays, permission: "bookings.manage" },
      { href: "/manage/guests", label: "Guests", icon: Users, permission: "guests.view" },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/manage/setup", label: "Tables & areas", icon: Settings2, permission: "setup.manage" },
      { href: "/manage/team", label: "Staff accounts", icon: ShieldCheck, permission: "users.manage" },
    ],
  },
];
