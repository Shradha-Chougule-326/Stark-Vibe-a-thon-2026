import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";
import { sessionFromRequest } from "./auth";
import { queryOne } from "./db";
import { can, type Permission, type Role } from "./permissions";
import type { ApiErrorBody } from "./types";

/** An error with an HTTP status that is safe to show to the user. */
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new HttpError(404, `Sorry, we couldn't find this ${what.toLowerCase()}. It may have been removed.`);
export const conflict = (message: string) => new HttpError(409, message);

function zodFieldErrors(error: ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_";
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

export function parseOrThrow<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new HttpError(422, "Some details are missing or not correct. Please check the fields marked in red.", zodFieldErrors(result.error));
  }
  return result.data;
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new HttpError(400, "We couldn't read the information sent. Please try again.");
  }
}

export function parseId(raw: string, what = "Record"): number {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw notFound(what);
  return n;
}

/** Postgres error codes we translate into friendly messages. */
const PG_MESSAGES: Record<string, { status: number; message: string }> = {
  "23P01": { status: 409, message: "Sorry, this table is already booked at that time. Please choose another table or a different time." },
  "23505": { status: 409, message: "This already exists. Please use a different value." },
  "23503": { status: 409, message: "This can't be removed because it is used elsewhere." },
  "23514": { status: 422, message: "Some details are not valid. Please check and try again." },
};

const UNIQUE_MESSAGES: Record<string, string> = {
  customers_phone_unique: "A guest with this phone number already exists.",
  restaurant_tables_number_unique: "A table with this number already exists.",
  dining_areas_name_unique: "An area with this name already exists.",
};

/** Wraps a route handler so every error becomes a consistent JSON response. */
export function handle<Args extends unknown[]>(fn: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await fn(...args);
    } catch (error) {
      unstable_rethrow(error); // let Next.js internal control-flow errors (e.g. prerender bailout) through
      return errorResponse(error);
    }
  };
}

/**
 * Like `handle`, but the caller must be signed in (401) and hold `permission` (403).
 * Handlers can read the caller with `sessionFromRequest(request)`.
 */
export function authorize<Args extends [Request, ...unknown[]]>(
  permission: Permission,
  fn: (...args: Args) => Promise<Response>,
) {
  return handle(async (...args: Args) => {
    const session = sessionFromRequest(args[0]);
    if (!session) throw new HttpError(401, "Please sign in to continue.");
    // The cookie can be up to 12 h old: re-check the account so a switched-off account
    // or a changed role takes effect immediately.
    const current = await queryOne<{ role: Role; is_active: boolean }>("SELECT role, is_active FROM users WHERE id = $1", [session.uid]);
    if (!current?.is_active) throw new HttpError(401, "Your session has ended. Please sign in again.");
    if (!can(current.role, permission)) {
      throw new HttpError(403, "Sorry, your account doesn't have access to this. Please ask a manager.");
    }
    return fn(...args);
  });
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    return NextResponse.json<ApiErrorBody>(
      { error: error.message, fieldErrors: error.fieldErrors },
      { status: error.status },
    );
  }
  const pg = error as { code?: string; constraint?: string };
  if (pg?.code && PG_MESSAGES[pg.code]) {
    const { status, message } = PG_MESSAGES[pg.code];
    const specific = pg.constraint ? UNIQUE_MESSAGES[pg.constraint] : undefined;
    return NextResponse.json<ApiErrorBody>({ error: specific ?? message }, { status });
  }
  console.error("[api] unexpected error", error);
  return NextResponse.json<ApiErrorBody>({ error: "Sorry, something went wrong on our side. Please try again in a moment." }, { status: 500 });
}
