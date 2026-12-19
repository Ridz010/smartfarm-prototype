import type { GroupThreshold } from "@/lib/domain/types";
import { soilLevel } from "@/lib/domain/status";
import { cn } from "@/lib/utils";
import { LEVEL_FILL } from "./status";

/**
 * The dashboard's recurring motif: a 0-100% ruler with the target band shaded
 * and a tick for the current reading. Kader see at once whether a bed is
 * inside its band, instead of comparing three numbers.
 */
export function MoistureBand({
  value,
  band,
  className,
  showScale = false,
  label,
}: {
  value: number | null | undefined;
  band: GroupThreshold;
  className?: string;
  showScale?: boolean;
  label: string;
}) {
  const level = soilLevel(value ?? null, band);
  const pos = value === null || value === undefined ? null : Math.max(0, Math.min(100, value));
  return (
    <div className={cn("w-full", className)}>
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pos ?? undefined}
        aria-valuetext={
          pos === null ? "Tidak ada data" : `${Math.round(pos)} persen, target ${band.minPct} sampai ${band.maxPct} persen`
        }
        className="relative h-2.5 w-full rounded-full bg-muted"
      >
        <div
          className="absolute inset-y-0 rounded-full bg-primary-soft ring-1 ring-primary/25 ring-inset"
          style={{ left: `${band.minPct}%`, width: `${band.maxPct - band.minPct}%` }}
        />
        {pos !== null && (
          <div
            className="absolute top-1/2 h-4.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card transition-[left] duration-500 ease-out"
            style={{ left: `${pos}%`, background: LEVEL_FILL[level] }}
          />
        )}
      </div>
      {showScale && (
        <div className="num mt-1 flex justify-between text-[11px] text-muted-foreground">
          <span>0%</span>
          <span>
            target {band.minPct}–{band.maxPct}%
          </span>
          <span>100%</span>
        </div>
      )}
    </div>
  );
}
