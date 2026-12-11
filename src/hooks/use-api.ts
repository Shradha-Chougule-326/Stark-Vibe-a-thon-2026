"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, errorMessage } from "@/lib/api-client";

interface Result<T> {
  url: string;
  version: number;
  data?: T;
  error?: string;
}

/**
 * Loads JSON from `url` (pass null to skip). Keeps showing the previous data for the
 * same URL while it reloads, so periodic refreshes don't flash skeletons.
 */
export function useApi<T>(url: string | null, options: { refreshMs?: number; signal?: number } = {}) {
  const { refreshMs, signal = 0 } = options;
  const [localVersion, setVersion] = useState(0);
  // `signal` lets a parent refresh several panels at once (bump it after any change).
  const version = localVersion + signal;
  const [result, setResult] = useState<Result<T> | null>(null);

  useEffect(() => {
    if (!url) return;
    let cancelled = false;
    apiFetch<T>(url).then(
      (data) => !cancelled && setResult({ url, version, data }),
      (err) => !cancelled && setResult({ url, version, error: errorMessage(err) }),
    );
    return () => {
      cancelled = true;
    };
  }, [url, version]);

  useEffect(() => {
    if (!refreshMs) return;
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") setVersion((v) => v + 1);
    }, refreshMs);
    return () => clearInterval(timer);
  }, [refreshMs]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  const sameUrl = result !== null && result.url === url;
  const fresh = sameUrl && result.version === version;
  return {
    data: sameUrl ? result.data : undefined,
    error: fresh ? result.error : undefined,
    /** True until the first response for this URL arrives. */
    isLoading: url !== null && !sameUrl,
    /** True while any request (including background refresh) is in flight. */
    isFetching: url !== null && !fresh,
    reload,
  };
}
