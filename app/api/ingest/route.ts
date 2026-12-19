import { connection } from "next/server";
import { isSiteId } from "@/lib/domain/sites";
import { parseTelemetry } from "@/lib/domain/telemetry-guard";
import { jsonError, readJson } from "@/server/api";
import { serverEnv } from "@/server/env";
import { getHub } from "@/server/hub";

/**
 * HTTP fallback for `npm run simulate` when no HiveMQ credentials exist.
 * POST telemetry here; the response carries the latest command, standing in
 * for the retained MQTT command topic the simulator cannot subscribe to.
 */
function authorized(req: Request) {
  const token = serverEnv().ingestToken;
  return !token || req.headers.get("authorization") === `Bearer ${token}`;
}

export async function POST(req: Request) {
  await connection();
  if (!authorized(req)) return jsonError(401, "Token ingest salah.");
  const t = parseTelemetry(await readJson<unknown>(req));
  if (!t) return jsonError(400, "Payload telemetri tidak valid (schema toga.telemetry.v1).", "INVALID");
  const hub = getHub();
  hub.ingest(t, "HTTP_SIMULATOR");
  return Response.json({ ok: true, command: hub.outbox(t.siteId) });
}

export async function GET(req: Request) {
  await connection();
  if (!authorized(req)) return jsonError(401, "Token ingest salah.");
  const siteId = new URL(req.url).searchParams.get("siteId") ?? "";
  if (!isSiteId(siteId)) return jsonError(404, "Titik lokasi tidak ditemukan.");
  return Response.json({ command: getHub().outbox(siteId) });
}
