import type { ConnectionStatus, GroupThreshold, PowerStatus } from "./types";

/** One status vocabulary for every sensor, so kader learn three colours once. */
export type Level = "aman" | "cek" | "bahaya" | "idle";

export const LEVEL_LABEL: Record<Level, string> = {
  aman: "Aman",
  cek: "Perlu Cek",
  bahaya: "Bahaya",
  idle: "Tidak ada data",
};

/** Soil: inside the group band is safe. More than 10 points outside means the
 *  plant is already stressed (wilting, or waterlogged rhizome), not just drifting. */
export function soilLevel(pct: number | null | undefined, band: GroupThreshold): Level {
  if (pct === null || pct === undefined) return "idle";
  if (pct < band.minPct - 10 || pct > band.maxPct + 10) return "bahaya";
  if (pct < band.minPct || pct > band.maxPct) return "cek";
  return "aman";
}

export function soilWord(pct: number | null | undefined, band: GroupThreshold): string {
  if (pct === null || pct === undefined) return "Tidak ada data";
  if (pct < band.minPct) return "Terlalu kering";
  if (pct > band.maxPct) return "Terlalu basah";
  return "Lembap pas";
}

/** Tank: warn 15 points above the interlock so kader can refill before the lock trips. */
export function tankLevel(pct: number | null | undefined, minSafePct: number): Level {
  if (pct === null || pct === undefined) return "idle";
  if (pct <= minSafePct) return "bahaya";
  if (pct <= minSafePct + 15) return "cek";
  return "aman";
}

/** Irrigation water pH. Outside 6.0-7.8 nutrient uptake drops for most herbs. */
export function phLevel(ph: number | null | undefined): Level {
  if (ph === null || ph === undefined) return "idle";
  if (ph < 5.5 || ph > 8.5) return "bahaya";
  if (ph < 6.0 || ph > 7.8) return "cek";
  return "aman";
}

/** Turbidity of filtered river water. Above 10 NTU the filter is likely clogging;
 *  above 50 NTU sediment will block nozzles and valves. */
export function turbidityLevel(ntu: number | null | undefined): Level {
  if (ntu === null || ntu === undefined) return "idle";
  if (ntu > 50) return "bahaya";
  if (ntu > 10) return "cek";
  return "aman";
}

export function powerLevel(status: PowerStatus | null | undefined): Level {
  if (!status) return "idle";
  if (status === "FAULT") return "bahaya";
  if (status === "VOLTAGE_DROP") return "cek";
  return "aman";
}

export const POWER_LABEL: Record<PowerStatus, string> = {
  OK: "Normal",
  VOLTAGE_DROP: "Tegangan turun",
  FAULT: "Gangguan",
};

export function connectionLevel(status: ConnectionStatus): Level {
  if (status === "OFFLINE") return "bahaya";
  if (status === "DEGRADED") return "cek";
  return "aman";
}

export const CONNECTION_LABEL: Record<ConnectionStatus, string> = {
  ONLINE: "Online",
  DEGRADED: "Sinyal lemah",
  OFFLINE: "Offline, mode lokal",
};

export function airTempLevel(c: number | null | undefined): Level {
  if (c === null || c === undefined) return "idle";
  if (c >= 38) return "bahaya";
  if (c >= 34) return "cek";
  return "aman";
}

export function worstLevel(levels: Level[]): Level {
  if (levels.includes("bahaya")) return "bahaya";
  if (levels.includes("cek")) return "cek";
  if (levels.every((l) => l === "idle")) return "idle";
  return "aman";
}
