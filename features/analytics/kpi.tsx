"use client";

import { cycleAchievementPct, summarizePhase, waterEfficiencyPct, type PhaseSummary } from "@/lib/domain/metrics";
import type { DailyWaterLog, FilterMaintenanceLog } from "@/lib/domain/types";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useSiteData } from "../live/use-site-data";

export interface WaterLogsResponse {
  logs: DailyWaterLog[];
  filterLogs: FilterMaintenanceLog[];
  demoData: boolean;
}

export interface KpiResult {
  before: PhaseSummary;
  after: PhaseSummary;
  efficiency: number | null;
  cycles: number | null;
}

export function computeKpi(logs: DailyWaterLog[]): KpiResult {
  const before = summarizePhase(logs, "AWAL");
  const after = summarizePhase(logs, "PASCA");
  return { before, after, efficiency: waterEfficiencyPct(before, after), cycles: cycleAchievementPct(after) };
}

export function useWaterLogs() {
  return useSiteData<WaterLogsResponse>("/water-logs");
}

/**
 * Progress against a proposal target. The target line is drawn on the bar so
 * "achieved or not" reads without comparing two numbers.
 */
export function TargetMeter({
  label,
  value,
  target,
  max,
  unit = "%",
  caption,
}: {
  label: string;
  value: number | null;
  target: number;
  max: number;
  unit?: string;
  caption?: string;
}) {
  const met = value !== null && value >= target;
  const w = value === null ? 0 : Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium">{label}</p>
        <p className={cn("text-sm font-medium", value === null ? "text-muted-foreground" : met ? "text-ok" : "text-warn")}>
          {value === null ? "Belum cukup data" : met ? "Target tercapai" : "Belum tercapai"}
        </p>
      </div>
      <p className="num mt-1 font-medium text-[34px] leading-none">
        {value === null ? "–" : fmt(value, 1)}
        <span className="text-xl">{unit}</span>
        <span className="ml-2 font-sans text-sm text-muted-foreground">
          target ≥ {target}
          {unit}
        </span>
      </p>
      <div
        className="relative mt-2 h-2.5 rounded-full bg-muted"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value ?? undefined}
      >
        <div
          className={cn("absolute inset-y-0 left-0 rounded-full", met ? "bg-primary" : "bg-warn-mark")}
          style={{ width: `${w}%` }}
        />
        <div
          className="absolute -top-1 -bottom-1 w-0.5 rounded bg-foreground"
          style={{ left: `${(target / max) * 100}%` }}
          title={`Target ${target}${unit}`}
        />
      </div>
      {caption && <p className="mt-1.5 text-xs text-muted-foreground">{caption}</p>}
    </div>
  );
}
