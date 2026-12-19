import "server-only";
import { fmt } from "@/lib/format";
import type { AlertType, Bed, ControlConfig, TelemetryPayload } from "@/lib/domain/types";

export interface AlertCondition {
  type: AlertType;
  bedId?: string;
  detail: string;
}

/** Key used to de-duplicate: one open alert per type (per bed for soil alerts). */
export const conditionKey = (c: { type: AlertType; bedId?: string }) => `${c.type}:${c.bedId ?? "-"}`;

/**
 * Turns one telemetry frame into the set of conditions that are currently true.
 * The hub diffs this set against open alerts, so an alert opens once and is
 * marked "kondisi sudah normal" when the reading recovers, instead of flapping.
 */
export function evaluateConditions(
  t: TelemetryPayload,
  config: ControlConfig,
  beds: Bed[],
): AlertCondition[] {
  const out: AlertCondition[] = [];
  const s = t.sensors;

  if (t.actuator.safetyLocked && t.actuator.lockReason === "TANK_LOW") {
    out.push({
      type: "TANK_LOW",
      detail: `Level tandon ${fmt(s.waterLevelPct, 0)}% (batas aman ${config.tankMinSafePct}%).`,
    });
  }
  if (t.power.status === "FAULT") {
    out.push({ type: "POWER_FAULT", detail: `Tegangan ${fmt(t.power.voltageV, 1)} V, di bawah 10,5 V.` });
  } else if (t.power.status === "VOLTAGE_DROP") {
    out.push({ type: "POWER_DROP", detail: `Tegangan ${fmt(t.power.voltageV, 1)} V, normalnya 12 V ke atas.` });
  }
  if (s.turbidityNtu > 10) {
    out.push({ type: "WATER_TURBID", detail: `Kekeruhan ${fmt(s.turbidityNtu, 1)} NTU (batas 10 NTU).` });
  }
  if (s.waterPh < 6.0 || s.waterPh > 7.8) {
    out.push({ type: "WATER_PH", detail: `pH air ${fmt(s.waterPh, 1)} (wajar 6,0 sampai 7,8).` });
  }

  // Soil alerts use a 5-point grace margin outside the band, so normal drift
  // just before the valve opens does not page anyone.
  for (const reading of s.soil) {
    const bed = beds.find((b) => b.id === reading.bedId);
    if (!bed) continue;
    const band = config.groups[bed.group];
    if (reading.moisturePct < band.minPct - 5) {
      out.push({
        type: "SOIL_DRY",
        bedId: bed.id,
        detail: `${bed.name} (${bed.plants.join(", ")}): ${fmt(reading.moisturePct, 0)}%, batas bawah ${band.minPct}%.`,
      });
    } else if (reading.moisturePct > band.maxPct + 5) {
      out.push({
        type: "SOIL_WET",
        bedId: bed.id,
        detail: `${bed.name} (${bed.plants.join(", ")}): ${fmt(reading.moisturePct, 0)}%, batas atas ${band.maxPct}%.`,
      });
    }
  }
  return out;
}
