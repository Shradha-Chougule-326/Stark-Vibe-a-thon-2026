import type { ApiErrorBody } from "./types";

export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public fieldErrors: Record<string, string[] | undefined> = {},
  ) {
    super(message);
  }
}

/** fetch() wrapper for our JSON API: throws ApiClientError with the server's message on failure. */
export async function apiFetch<T>(url: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? "GET",
      headers: options.body !== undefined ? { "Content-Type": "application/json" } : undefined,
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      cache: "no-store",
    });
  } catch {
    throw new ApiClientError("Can't reach the server. Check your connection and try again.", 0);
  }
  if (response.status === 204) return undefined as T;

  const data: unknown = await response.json().catch(() => null);
  // Session ended inside a signed-in area: go to the sign-in page instead of showing errors everywhere.
  const path = typeof window !== "undefined" ? window.location.pathname : "";
  if (response.status === 401 && (path.startsWith("/manage") || path.startsWith("/account")) && !url.startsWith("/api/auth/")) {
    // Full reload on purpose: this helper runs outside React, and the proxy then shows the login page.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?next=${encodeURIComponent(path)}`);
  }
  if (!response.ok) {
    const body = (data ?? {}) as Partial<ApiErrorBody>;
    throw new ApiClientError(body.error ?? `Request failed (${response.status})`, response.status, body.fieldErrors);
  }
  return data as T;
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}
