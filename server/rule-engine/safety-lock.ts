import "server-only";
import { validateCommand, type CommandCheck } from "@/lib/domain/safety";
import type { ControlConfig, OperatingMode, PumpState, Role, TelemetryPayload } from "@/lib/domain/types";

export interface CommandRequest {
  mode: OperatingMode;
  pumpState: PumpState;
  config: ControlConfig;
}

export type AuthorizedCheck = CommandCheck | { ok: false; code: "FORBIDDEN"; message: string };

/**
 * Server gate for every control command, in order:
 *  1. role: observers are read-only; only Tim Teknis may change thresholds/schedule,
 *  2. shape and ranges of the config,
 *  3. the tank/power interlock against the latest telemetry.
 * The ESP32 repeats step 3 on its own, so a stale snapshot here can never run the pump dry.
 *
 * NOTE: the role comes from a demo header until real auth exists. It models the
 * PRD access matrix; it is not a security boundary.
 */
export function checkCommand(
  req: CommandRequest,
  current: ControlConfig,
  telemetry: TelemetryPayload | null,
  role: Role,
): AuthorizedCheck {
  if (role === "PENGAMAT") {
    return { ok: false, code: "FORBIDDEN", message: "Peran pengamat hanya bisa melihat data." };
  }
  const configChanged = JSON.stringify(req.config) !== JSON.stringify(current);
  if (configChanged && role !== "TEKNIS") {
    return {
      ok: false,
      code: "FORBIDDEN",
      message: "Ambang batas dan jadwal hanya bisa diubah oleh Tim Teknis.",
    };
  }
  return validateCommand(req, telemetry);
}

export function parseRole(value: string | null): Role {
  return value === "TEKNIS" || value === "PENGAMAT" ? value : "KADER";
}
