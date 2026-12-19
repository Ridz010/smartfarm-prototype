import type { TelemetryPayload } from "./types";
import { isSiteId } from "./sites";

/**
 * Runtime guard + normalisation for telemetry arriving from MQTT or HTTP.
 * Firmware bugs and loose wiring produce garbage; a single bad frame must
 * not lock the pump, fire a false alert, or crash the subscriber.
 */

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const clampPct = (v: number) => Math.min(100, Math.max(0, v));

export function parseTelemetry(input: unknown): TelemetryPayload | null {
  if (typeof input !== "object" || input === null) return null;
  const p = input as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  if (p.schema !== "toga.telemetry.v1" || typeof p.siteId !== "string" || !isSiteId(p.siteId)) return null;
  const s = p.sensors;
  const a = p.actuator;
  if (!s || !a || !p.power) return null;

  const required = [s.waterLevelPct, s.waterVolumeL, s.flowRateLpm, s.airTempC, s.airHumidityPct, s.waterPh, s.turbidityNtu];
  if (!required.every(isNum)) return null;
  if (!Array.isArray(s.soil)) return null;

  return {
    schema: "toga.telemetry.v1",
    deviceId: String(p.deviceId ?? ""),
    siteId: p.siteId,
    seq: isNum(p.seq) ? p.seq : 0,
    timestamp: typeof p.timestamp === "string" && !Number.isNaN(Date.parse(p.timestamp)) ? p.timestamp : new Date().toISOString(),
    power: {
      status: p.power.status === "FAULT" || p.power.status === "VOLTAGE_DROP" ? p.power.status : "OK",
      voltageV: isNum(p.power.voltageV) ? p.power.voltageV : 0,
    },
    network: { rssiDbm: isNum(p.network?.rssiDbm) ? p.network.rssiDbm : -127 },
    sensors: {
      // A capacitive soil probe with a broken wire reads 0% (or exactly 100% when shorted).
      // Dropping those values shows "Tidak ada data" instead of a false "terlalu kering".
      soil: s.soil
        .filter((r: any) => typeof r?.bedId === "string" && isNum(r.moisturePct) && r.moisturePct > 0 && r.moisturePct < 100) // eslint-disable-line @typescript-eslint/no-explicit-any
        .map((r: any) => ({ bedId: r.bedId, moisturePct: r.moisturePct })), // eslint-disable-line @typescript-eslint/no-explicit-any
      waterLevelPct: clampPct(s.waterLevelPct),
      waterVolumeL: Math.max(0, s.waterVolumeL),
      flowRateLpm: Math.max(0, s.flowRateLpm),
      flowTodayL: isNum(s.flowTodayL) ? Math.max(0, s.flowTodayL) : 0,
      airTempC: s.airTempC,
      airHumidityPct: clampPct(s.airHumidityPct),
      waterPh: Math.min(14, Math.max(0, s.waterPh)),
      turbidityNtu: Math.max(0, s.turbidityNtu),
    },
    actuator: {
      mode: a.mode === "MANUAL" ? "MANUAL" : "AUTO",
      pumpState: a.pumpState === "ON" ? "ON" : "OFF",
      safetyLocked: Boolean(a.safetyLocked),
      lockReason: a.lockReason === "TANK_LOW" || a.lockReason === "POWER_FAULT" ? a.lockReason : null,
      openValves: Array.isArray(a.openValves) ? a.openValves.filter((v: unknown) => typeof v === "string") : [],
      controlSource: a.controlSource === "CLOUD" ? "CLOUD" : "LOCAL",
    },
  };
}
