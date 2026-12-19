import type {
  CommandPayload,
  ControlConfig,
  LockReason,
  PowerStatus,
  TelemetryPayload,
} from "./types";

/**
 * Safety interlock. The SAME function runs in three places:
 *  1. the dashboard, to disable the "Nyalakan pompa" button,
 *  2. the backend, to reject a command before it is published,
 *  3. the ESP32 (mirrored in simulator/device-model.ts), which has the final say
 *     because it must protect the pump even when the cloud is unreachable.
 * Defence in depth: the UI lock is only a convenience, never the guarantee.
 */

/** Re-arm margin. Without it the relay chatters on/off while a slowly refilling
 *  tank hovers around the limit, which wears the relay and runs the pump dry. */
export const TANK_REARM_MARGIN_PCT = 5;

export interface InterlockInput {
  waterLevelPct: number | null;
  powerStatus: PowerStatus | null;
  tankMinSafePct: number;
  /** Lock state from the previous evaluation (device reports it as actuator.safetyLocked). */
  wasLocked: boolean;
  wasLockReason?: LockReason;
}

export interface InterlockResult {
  locked: boolean;
  reason: LockReason;
}

export function evaluateInterlock(input: InterlockInput): InterlockResult {
  // A pump running on a failing supply can stall and burn its winding.
  if (input.powerStatus === "FAULT") return { locked: true, reason: "POWER_FAULT" };

  // Unknown level counts as empty: we never run the pump on a guess.
  if (input.waterLevelPct === null) return { locked: true, reason: "TANK_LOW" };

  const limit = input.tankMinSafePct;
  if (input.waterLevelPct <= limit) return { locked: true, reason: "TANK_LOW" };

  const stillRecovering =
    input.wasLocked &&
    input.wasLockReason === "TANK_LOW" &&
    input.waterLevelPct < limit + TANK_REARM_MARGIN_PCT;
  if (stillRecovering) return { locked: true, reason: "TANK_LOW" };

  return { locked: false, reason: null };
}

export function interlockFromTelemetry(
  telemetry: TelemetryPayload | null,
  config: ControlConfig,
): InterlockResult {
  if (!telemetry) return { locked: true, reason: "TANK_LOW" };
  const computed = evaluateInterlock({
    waterLevelPct: telemetry.sensors.waterLevelPct,
    powerStatus: telemetry.power.status,
    tankMinSafePct: config.tankMinSafePct,
    wasLocked: telemetry.actuator.safetyLocked,
    wasLockReason: telemetry.actuator.lockReason,
  });
  // If the device itself reports a lock, respect it even if our math disagrees:
  // its sensors are the source of truth.
  if (telemetry.actuator.safetyLocked && !computed.locked) {
    return { locked: true, reason: telemetry.actuator.lockReason ?? "TANK_LOW" };
  }
  return computed;
}

export const LOCK_MESSAGE: Record<Exclude<LockReason, null>, string> = {
  TANK_LOW: "Tandon rendah, pompa dikunci otomatis. Periksa sumber air dan saringan sebelum menyalakan lagi.",
  POWER_FAULT: "Listrik terganggu, pompa dikunci agar tidak rusak. Periksa sambungan daya dan aki.",
};

export type CommandCheck =
  | { ok: true }
  | { ok: false; code: "INTERLOCK" | "INVALID"; message: string };

/** Backend validation for a command before it reaches MQTT. */
export function validateCommand(
  command: Pick<CommandPayload, "mode" | "pumpState" | "config">,
  telemetry: TelemetryPayload | null,
): CommandCheck {
  const { config } = command;
  if (config.tankMinSafePct < 10 || config.tankMinSafePct > 60) {
    return { ok: false, code: "INVALID", message: "Batas aman tandon harus di antara 10% dan 60%." };
  }
  for (const [group, band] of Object.entries(config.groups)) {
    if (band.minPct < 5 || band.maxPct > 95 || band.maxPct - band.minPct < 10) {
      return {
        ok: false,
        code: "INVALID",
        message: `Ambang ${group} tidak valid: batas atas minimal 10% di atas batas bawah.`,
      };
    }
  }
  if (config.schedule.length > 4) {
    return { ok: false, code: "INVALID", message: "Jadwal siram maksimal 4 slot per hari." };
  }
  for (const slot of config.schedule) {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.time) || slot.durationMin < 1 || slot.durationMin > 60) {
      return { ok: false, code: "INVALID", message: "Jam siram harus format JJ:MM dengan durasi 1 sampai 60 menit." };
    }
  }

  const wantsPump = command.mode === "MANUAL" && command.pumpState === "ON";
  if (wantsPump) {
    const lock = interlockFromTelemetry(telemetry, config);
    if (lock.locked && lock.reason) {
      return { ok: false, code: "INTERLOCK", message: LOCK_MESSAGE[lock.reason] };
    }
  }
  return { ok: true };
}
