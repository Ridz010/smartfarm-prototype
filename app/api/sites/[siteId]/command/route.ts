import type { ControlConfig, OperatingMode, PumpState } from "@/lib/domain/types";
import { jsonError, readJson, roleOf, siteContext } from "@/server/api";

interface Body {
  mode?: OperatingMode;
  pumpState?: PumpState;
  config?: ControlConfig;
}

/**
 * Change mode, switch the pump manually, or update thresholds/schedule.
 * The interlock is enforced here (409) and again on the ESP32.
 */
export async function POST(req: Request, ctx: RouteContext<"/api/sites/[siteId]/command">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const body = await readJson<Body>(req);
  if (!body || (body.mode !== "AUTO" && body.mode !== "MANUAL")) {
    return jsonError(400, "Mode harus AUTO atau MANUAL.", "INVALID");
  }
  const current = c.hub.snapshot(c.siteId).config;
  const result = c.hub.sendCommand(
    c.siteId,
    {
      mode: body.mode,
      pumpState: body.pumpState === "ON" ? "ON" : "OFF",
      config: body.config ?? current,
    },
    roleOf(req),
  );
  if (!result.ok) {
    const status = result.code === "INTERLOCK" ? 409 : result.code === "FORBIDDEN" ? 403 : 400;
    return jsonError(status, result.message, result.code);
  }
  return Response.json({ pending: result.pending });
}
