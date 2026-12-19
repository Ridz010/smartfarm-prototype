import type { DailyWaterLog, Phase } from "./types";

/** Tank volume from the ultrasonic level reading. Assumes a straight-walled tandon,
 *  which holds for the vertical PE tanks used at both sites. */
export function tankLiters(levelPct: number, capacityL: number): number {
  return Math.round((Math.max(0, Math.min(100, levelPct)) / 100) * capacityL);
}

/** Minutes the remaining usable water lasts at the current draw.
 *  Only the water above the interlock limit is usable: below it the pump is locked. */
export function minutesOfWaterLeft(
  levelPct: number,
  minSafePct: number,
  capacityL: number,
  flowLpm: number,
): number | null {
  if (flowLpm <= 0.1) return null;
  const usableL = ((levelPct - minSafePct) / 100) * capacityL;
  if (usableL <= 0) return 0;
  return Math.round(usableL / flowLpm);
}

export interface PhaseSummary {
  phase: Phase;
  days: number;
  totalLiters: number;
  /** Average daily litres per square metre of planted bed. */
  litersPerM2PerDay: number;
  cyclesPlanned: number;
  cyclesActual: number;
  manualMinutes: number;
  rainDays: number;
}

export function summarizePhase(logs: DailyWaterLog[], phase: Phase): PhaseSummary {
  const rows = logs.filter((l) => l.phase === phase);
  const days = new Set(rows.map((r) => r.date));
  const totalLiters = rows.reduce((s, r) => s + r.liters, 0);
  // Area per day = sum of bed areas logged that day. Dividing litres by this
  // normalises for beds added or skipped mid-period.
  const areaDays = rows.reduce((s, r) => s + r.areaM2, 0);
  return {
    phase,
    days: days.size,
    totalLiters,
    litersPerM2PerDay: areaDays > 0 ? totalLiters / areaDays : 0,
    cyclesPlanned: rows.reduce((s, r) => s + r.cyclesPlanned, 0),
    cyclesActual: rows.reduce((s, r) => s + r.cyclesActual, 0),
    manualMinutes: rows.reduce((s, r) => s + r.manualMinutes, 0),
    rainDays: new Set(rows.filter((r) => r.rained).map((r) => r.date)).size,
  };
}

/** Efisiensi (%) = (L/m2 awal - L/m2 akhir) / L/m2 awal x 100. Proposal target: >= 10%. */
export function waterEfficiencyPct(before: PhaseSummary, after: PhaseSummary): number | null {
  if (before.days === 0 || after.days === 0 || before.litersPerM2PerDay === 0) return null;
  return ((before.litersPerM2PerDay - after.litersPerM2PerDay) / before.litersPerM2PerDay) * 100;
}

/** Ketercapaian siklus siram (%) = actual / scheduled. Proposal target: >= 90%. */
export function cycleAchievementPct(summary: PhaseSummary): number | null {
  if (summary.cyclesPlanned === 0) return null;
  return (summary.cyclesActual / summary.cyclesPlanned) * 100;
}

export const KPI_TARGET = {
  efficiencyPct: 10,
  cycleAchievementPct: 90,
} as const;

export interface DailyPoint {
  date: string;
  phase: Phase;
  litersPerM2: number;
  soilAvgPct: number;
  cyclesPlanned: number;
  cyclesActual: number;
  rained: boolean;
}

export function dailySeries(logs: DailyWaterLog[]): DailyPoint[] {
  const byDate = new Map<string, DailyWaterLog[]>();
  for (const l of logs) {
    const list = byDate.get(l.date) ?? [];
    list.push(l);
    byDate.set(l.date, list);
  }
  return [...byDate.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, rows]) => {
      const area = rows.reduce((s, r) => s + r.areaM2, 0);
      return {
        date,
        phase: rows[0].phase,
        litersPerM2: area > 0 ? rows.reduce((s, r) => s + r.liters, 0) / area : 0,
        soilAvgPct: rows.reduce((s, r) => s + r.soilMoistureAvgPct, 0) / rows.length,
        cyclesPlanned: rows.reduce((s, r) => s + r.cyclesPlanned, 0),
        cyclesActual: rows.reduce((s, r) => s + r.cyclesActual, 0),
        rained: rows.some((r) => r.rained),
      };
    });
}
