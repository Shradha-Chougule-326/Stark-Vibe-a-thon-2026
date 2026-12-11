import { NextResponse } from "next/server";
import { handle, HttpError } from "@/lib/api";
import { sessionFromRequest } from "@/lib/auth";
import { queryOne } from "@/lib/db";
import { can, homeFor, type Permission, type Role } from "@/lib/permissions";

const ALL: Permission[] = ["service.run", "bookings.manage", "guests.view", "guests.edit", "guests.delete", "setup.manage", "users.manage", "account.own"];

/** The signed-in user (live from the database) and what they may do, used to build menus. */
export const GET = handle(async (request: Request) => {
  const s = sessionFromRequest(request);
  const user = s
    ? await queryOne<{ full_name: string; email: string; role: Role; is_active: boolean }>(
        "SELECT full_name, email, role, is_active FROM users WHERE id = $1",
        [s.uid],
      )
    : null;
  if (!user?.is_active) throw new HttpError(401, "Not signed in");
  return NextResponse.json({
    name: user.full_name,
    email: user.email,
    role: user.role,
    home: homeFor(user.role),
    permissions: ALL.filter((p) => can(user.role, p)),
  });
});
