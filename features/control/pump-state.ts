import { interlockFromTelemetry, LOCK_MESSAGE } from "@/lib/domain/safety";
import type { LiveSnapshot } from "@/lib/domain/types";
import type { Level } from "@/lib/domain/status";

export interface PumpView {
  state: "ON" | "OFF" | "LOCKED" | "UNKNOWN";
  label: string;
  level: Level;
  locked: boolean;
  lockMessage: string | null;
}

/** One place that turns telemetry + interlock into what the pump UI shows. */
export function pumpView(snapshot: LiveSnapshot): PumpView {
  const t = snapshot.telemetry;
  if (!t) {
    return { state: "UNKNOWN", label: "Belum ada data", level: "idle", locked: true, lockMessage: "Belum ada data dari alat, pompa tidak bisa dikendalikan." };
  }
  const lock = interlockFromTelemetry(t, snapshot.config);
  if (lock.locked && lock.reason) {
    return { state: "LOCKED", label: "Terkunci", level: "bahaya", locked: true, lockMessage: LOCK_MESSAGE[lock.reason] };
  }
  return t.actuator.pumpState === "ON"
    ? { state: "ON", label: "Menyala", level: "aman", locked: false, lockMessage: null }
    : { state: "OFF", label: "Mati", level: "idle", locked: false, lockMessage: null };
}
