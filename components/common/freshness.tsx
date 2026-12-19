"use client";

import { useNow } from "@/hooks/use-now";
import { fmtAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

/** Seconds since `iso`, corrected for the phone's clock drift. Null until mounted. */
export function useAgeSec(iso: string | null | undefined, clockOffsetMs: number): number | null {
  const now = useNow();
  if (!iso || now === null) return null;
  return Math.max(0, (now + clockOffsetMs - Date.parse(iso)) / 1000);
}

/** "Data terakhir diterima 3 menit lalu": shown instead of a blank screen when data is late. */
export function Freshness({
  iso,
  clockOffsetMs,
  className,
  prefix = "Data terakhir diterima",
}: {
  iso: string | null | undefined;
  clockOffsetMs: number;
  className?: string;
  prefix?: string;
}) {
  const age = useAgeSec(iso, clockOffsetMs);
  if (!iso) return <span className={className}>Belum ada data dari alat</span>;
  return (
    <span className={cn("num", className)} suppressHydrationWarning>
      {prefix} {age === null ? "…" : fmtAgo(age)}
    </span>
  );
}
