"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { useLive } from "./live-provider";

export interface SiteData<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

interface Result<T> {
  key: string;
  data: T | null;
  error: string | null;
}

/**
 * Loads a REST resource under /api/sites/{siteId}. `refreshKey` lets a screen
 * refetch when the live stream signals a change (e.g. the open-alert set moved).
 * Loading is derived from "has the current request key answered yet", and the
 * previous data stays on screen while a refresh runs.
 */
export function useSiteData<T>(path: string, refreshKey: unknown = 0): SiteData<T> {
  const { siteId } = useLive();
  const [nonce, setNonce] = useState(0);
  const key = `${siteId}|${path}|${String(refreshKey)}|${nonce}`;
  const [result, setResult] = useState<Result<T>>({ key: "", data: null, error: null });

  useEffect(() => {
    const ctrl = new AbortController();
    api<T>(`/api/sites/${siteId}${path}`, { signal: ctrl.signal })
      .then((data) => setResult({ key, data, error: null }))
      .catch((err: unknown) => {
        if ((err as Error).name === "AbortError") return;
        const message = err instanceof ApiError ? err.message : "Terjadi kesalahan saat memuat data.";
        setResult((prev) => ({ key, data: prev.data, error: message }));
      });
    return () => ctrl.abort();
  }, [key, siteId, path]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  return { data: result.data, error: result.error, loading: result.key !== key, reload };
}
