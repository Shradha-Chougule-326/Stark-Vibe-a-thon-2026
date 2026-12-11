import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE, SESSION_HOURS, type Session } from "@/lib/auth";
import { homeFor } from "@/lib/permissions";

/** JSON response that also sets the signed session cookie. */
export function signedInResponse(session: Omit<Session, "exp">, status = 200) {
  const response = NextResponse.json(
    { name: session.name, email: session.email, role: session.role, home: homeFor(session.role) },
    { status },
  );
  response.cookies.set(SESSION_COOKIE, createSessionToken(session), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_HOURS * 3600,
  });
  return response;
}
