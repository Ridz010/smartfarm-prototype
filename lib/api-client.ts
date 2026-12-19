import type { Role } from "./domain/types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
  ) {
    super(message);
  }
}

/** Fetch wrapper for the dashboard: surfaces the server's Indonesian error message. */
export async function api<T>(
  path: string,
  opts: { method?: string; body?: unknown; role?: Role; signal?: AbortSignal } = {},
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: opts.method ?? (opts.body ? "POST" : "GET"),
      headers: {
        ...(opts.body ? { "Content-Type": "application/json" } : {}),
        ...(opts.role ? { "x-demo-role": opts.role } : {}),
      },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
      signal: opts.signal,
      cache: "no-store",
    });
  } catch (err) {
    if ((err as Error).name === "AbortError") throw err;
    throw new ApiError("Tidak bisa terhubung ke server. Periksa sinyal internet lalu coba lagi.", 0, "NETWORK");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(data?.error?.message ?? `Permintaan gagal (${res.status}).`, res.status, data?.error?.code);
  }
  return data as T;
}
