import { evaluateInterlock } from "@/lib/domain/safety";
import type {
  Bed,
  CommandPayload,
  ControlConfig,
  LockReason,
  OperatingMode,
  PowerStatus,
  PumpState,
  SiteProfile,
  TelemetryPayload,
} from "@/lib/domain/types";
import { todayWita, witaMinutesOfDay } from "@/lib/format";

/**
 * Behavioural model of one ESP32 controller + its garden. It mirrors what the
 * firmware does: it keeps the last config (as if stored in NVS), runs the
 * thresholds and schedule locally, and enforces the tank interlock itself.
 * Used by the in-process mock (no broker) and by `npm run simulate`.
 */

export type Scenario = "normal" | "kemarau" | "keruh" | "listrik" | "sinyal";

export interface DeviceModelOptions {
  site: SiteProfile;
  beds: Bed[];
  config: ControlConfig;
  scenarios: Scenario[];
  initialTankPct?: number;
}

const LPM_PER_VALVE = 3.2;
const MAX_PUMP_LPM = 10;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const jitter = (amp: number) => (Math.random() * 2 - 1) * amp;

export class DeviceModel {
  readonly site: SiteProfile;
  readonly beds: Bed[];
  private scenarios: Set<Scenario>;
  private config: ControlConfig;
  private mode: OperatingMode = "AUTO";
  private manualPump: PumpState = "OFF";
  private soil = new Map<string, number>();
  private valveOpen = new Set<string>();
  /** Beds being topped up by threshold control; kept open until they reach the target. */
  private wateringBeds = new Set<string>();
  private tankL: number;
  private ph = 6.8;
  private ntu = 7.5;
  private voltage = 12.6;
  private flowLpm = 0;
  private flowTodayL = 0;
  private dayKey = "";
  private seq = 0;
  private locked = false;
  private lockReason: LockReason = null;
  private controlSource: "CLOUD" | "LOCAL" = "LOCAL";

  constructor(opts: DeviceModelOptions) {
    this.site = opts.site;
    this.beds = opts.beds;
    this.config = structuredClone(opts.config);
    this.scenarios = new Set(opts.scenarios);
    this.tankL = ((opts.initialTankPct ?? 68) / 100) * opts.site.tankCapacityL;
    if (this.scenarios.has("keruh")) this.ntu = 18;
    // Start each bed somewhere inside (or just below) its band so the demo shows
    // both steady beds and one that the auto mode is about to water.
    opts.beds.forEach((bed, i) => {
      const band = this.config.groups[bed.group];
      const start = i === 2 ? band.minPct + 0.4 : band.minPct + (band.maxPct - band.minPct) * (0.35 + 0.1 * (i % 3));
      this.soil.set(bed.id, start);
    });
  }

  /** Restores today's pumped volume after a reboot (firmware keeps it in NVS). */
  setFlowToday(liters: number) {
    this.flowTodayL = liters;
    this.dayKey = todayWita(new Date());
  }

  setLinkedToCloud(linked: boolean) {
    this.controlSource = linked ? "CLOUD" : "LOCAL";
  }

  applyCommand(cmd: Pick<CommandPayload, "mode" | "pumpState" | "config">) {
    this.config = structuredClone(cmd.config);
    this.mode = cmd.mode;
    // The device re-checks the interlock on its own; a cloud "ON" never bypasses it.
    this.manualPump = cmd.mode === "MANUAL" ? cmd.pumpState : "OFF";
  }

  /** Advance the model by dtSec of real time. */
  step(dtSec: number, now: Date) {
    const day = todayWita(now);
    if (day !== this.dayKey) {
      this.dayKey = day;
      this.flowTodayL = 0;
    }
    const minuteOfDay = witaMinutesOfDay(now);
    const hour = minuteOfDay / 60;
    const sun = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI)); // 0 at night, 1 at noon

    // Evapotranspiration: ~1%/h at night, up to ~4%/h at midday heat.
    const dryPerSec = (1 + 3 * sun) / 3600;
    const capacity = this.site.tankCapacityL;
    const levelPct = (this.tankL / capacity) * 100;

    this.voltage = this.scenarios.has("listrik")
      ? 11.3 + 0.9 * Math.sin(now.getTime() / 90_000) + jitter(0.15)
      : 12.6 + jitter(0.08);
    const powerStatus: PowerStatus = this.voltage < 10.5 ? "FAULT" : this.voltage < 11.5 ? "VOLTAGE_DROP" : "OK";

    const lock = evaluateInterlock({
      waterLevelPct: levelPct,
      powerStatus,
      tankMinSafePct: this.config.tankMinSafePct,
      wasLocked: this.locked,
      wasLockReason: this.lockReason,
    });
    this.locked = lock.locked;
    this.lockReason = lock.reason;

    // Decide which valves are open.
    this.valveOpen.clear();
    if (!this.locked) {
      if (this.mode === "MANUAL") {
        if (this.manualPump === "ON") this.beds.forEach((b) => this.valveOpen.add(b.id));
      } else {
        const inSlot = this.config.schedule.some((s) => {
          if (!s.enabled) return false;
          const [h, m] = s.time.split(":").map(Number);
          const start = h * 60 + m;
          return minuteOfDay >= start && minuteOfDay < start + s.durationMin;
        });
        for (const bed of this.beds) {
          const band = this.config.groups[bed.group];
          const v = this.soil.get(bed.id) ?? 0;
          // Threshold watering refills to 60% of the band, not to the max:
          // overshooting to the max is what leaves rhizome beds soggy.
          const target = band.minPct + (band.maxPct - band.minPct) * 0.6;
          const wasOpen = this.wateringBeds.has(bed.id);
          const needs = v < band.minPct || (wasOpen && v < target);
          const scheduled = inSlot && v < band.maxPct - 5;
          if (needs || scheduled) this.valveOpen.add(bed.id);
        }
      }
    }
    this.wateringBeds = new Set(this.valveOpen);

    const pumpOn = this.valveOpen.size > 0;
    this.flowLpm = pumpOn ? Math.min(MAX_PUMP_LPM, this.valveOpen.size * LPM_PER_VALVE) + jitter(0.15) : 0;
    const usedL = (this.flowLpm / 60) * dtSec;
    this.flowTodayL += usedL;

    // River intake through the filter refills the tank (float valve closes at 90%).
    const intakeLpm = this.scenarios.has("kemarau") ? 0.25 : 1.6;
    const inflowL = levelPct < 90 ? (intakeLpm / 60) * dtSec : 0;
    this.tankL = clamp(this.tankL - usedL + inflowL, 0, capacity);

    for (const bed of this.beds) {
      let v = this.soil.get(bed.id) ?? 50;
      v -= dryPerSec * dtSec;
      if (this.valveOpen.has(bed.id)) {
        // ~1.2 % per minute of watering per bed, slower on bigger beds.
        v += (1.2 * (12 / bed.areaM2)) * (dtSec / 60);
      }
      this.soil.set(bed.id, clamp(v, 5, 98));
    }

    // Filter slowly clogs, so turbidity creeps up until someone cleans it.
    const creepPerSec = (this.scenarios.has("keruh") ? 6 : 0.6) / 3600;
    this.ntu = clamp(this.ntu + creepPerSec * dtSec + jitter(0.05), 1, 120);
    this.ph = clamp(6.8 + 0.15 * Math.sin(now.getTime() / 600_000) + jitter(0.03), 4, 9.5);
  }

  telemetry(now: Date): TelemetryPayload {
    this.seq += 1;
    const levelPct = (this.tankL / this.site.tankCapacityL) * 100;
    const hour = witaMinutesOfDay(now) / 60;
    const sun = Math.max(0, Math.sin(((hour - 6) / 12) * Math.PI));
    const airTemp = 25 + 7.5 * sun + jitter(0.2);
    const rh = 88 - 22 * sun + jitter(0.8);
    const powerStatus: PowerStatus = this.voltage < 10.5 ? "FAULT" : this.voltage < 11.5 ? "VOLTAGE_DROP" : "OK";
    const pumpLoadSag = this.flowLpm > 0 ? 0.35 : 0;
    const rssiBase = this.scenarios.has("sinyal") ? -89 : -66;

    return {
      schema: "toga.telemetry.v1",
      deviceId: this.site.deviceId,
      siteId: this.site.id,
      seq: this.seq,
      timestamp: now.toISOString(),
      power: { status: powerStatus, voltageV: round(this.voltage - pumpLoadSag, 2) },
      network: { rssiDbm: Math.round(rssiBase + jitter(3)) },
      sensors: {
        soil: this.beds
          .filter((b) => b.hasProbe)
          .map((b) => ({ bedId: b.id, moisturePct: round((this.soil.get(b.id) ?? 0) + jitter(0.3), 1) })),
        waterLevelPct: round(levelPct, 1),
        waterVolumeL: Math.round(this.tankL),
        flowRateLpm: round(Math.max(0, this.flowLpm), 1),
        flowTodayL: Math.round(this.flowTodayL),
        airTempC: round(airTemp, 1),
        airHumidityPct: round(clamp(rh, 30, 99), 1),
        waterPh: round(this.ph, 2),
        turbidityNtu: round(this.ntu, 1),
      },
      actuator: {
        mode: this.mode,
        pumpState: this.flowLpm > 0 ? "ON" : "OFF",
        safetyLocked: this.locked,
        lockReason: this.lockReason,
        openValves: [...this.valveOpen],
        controlSource: this.controlSource,
      },
    };
  }

  /** Kader cleaned the filter: turbidity drops back to the post-filter baseline. */
  cleanFilter() {
    this.ntu = 4 + Math.random() * 2;
  }
}

function round(v: number, digits: number) {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

/** Default scenarios per site: RT 09 is the harder evaluation site (dry intake, weak signal). */
export const SITE_SCENARIOS: Record<string, Scenario[]> = {
  rt03: ["normal"],
  rt09: ["kemarau", "sinyal"],
};

export const SITE_START_TANK: Record<string, number> = {
  rt03: 68,
  rt09: 27,
};
