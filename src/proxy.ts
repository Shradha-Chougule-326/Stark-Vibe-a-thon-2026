import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { can, homeFor, permissionForPath } from "@/lib/permissions";

/**
 * Page-level authentication and authorization.
 * - Signed-out visitors of a protected page go to /login (and come back afterwards).
 * - Signed-in users without permission go to their own home page with a notice.
 * - Signed-in users opening /login or /register go straight to their home page.
 * API routes check permissions again on every request (see `authorize` in lib/api.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  if (pathname === "/login" || pathname === "/register") {
    return session ? NextResponse.redirect(new URL(homeFor(session.role), request.url)) : NextResponse.next();
  }

  const needed = permissionForPath(pathname);
  if (!needed) return NextResponse.next();

  if (!session) {
    const login = new URL("/login", request.url);
    login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }
  if (!can(session.role, needed)) {
    const home = new URL(homeFor(session.role), request.url);
    if (home.pathname !== pathname) home.searchParams.set("denied", "1");
    return NextResponse.redirect(home);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/login", "/register", "/manage", "/manage/:path*", "/account", "/account/:path*"],
};
