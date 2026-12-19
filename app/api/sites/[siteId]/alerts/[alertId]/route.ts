import { ALERT_COPY } from "@/lib/domain/alert-catalog";
import type { FilterMaintenanceLog } from "@/lib/domain/types";
import { todayWita } from "@/lib/format";
import { cleanText, forbidObserver, jsonError, readJson, roleOf, siteContext } from "@/server/api";
import { mirrorDoc } from "@/server/firebase/firebase-service";

/** Kader closes an alert ("Tandai selesai"), optionally logging filter maintenance in the same step. */
export async function PATCH(req: Request, ctx: RouteContext<"/api/sites/[siteId]/alerts/[alertId]">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const denied = forbidObserver(roleOf(req));
  if (denied) return denied;
  const { alertId } = await ctx.params;

  const alert = c.hub.store.alerts.find((a) => a.id === alertId && a.siteId === c.siteId);
  if (!alert) return jsonError(404, "Peringatan tidak ditemukan.");
  if (alert.resolvedAt) return jsonError(409, "Peringatan ini sudah ditandai selesai.", "ALREADY_RESOLVED");

  const b = await readJson<{ by?: string; note?: string; logFilter?: boolean }>(req);
  const by = cleanText(b?.by, 60);
  const note = cleanText(b?.note);
  if (!by || !note) return jsonError(400, "Nama kader dan tindakan yang dilakukan wajib diisi.", "INVALID");

  alert.resolvedAt = new Date().toISOString();
  alert.resolvedBy = by;
  alert.resolutionNote = note;
  mirrorDoc("alerts", alert.id, alert);

  if (b?.logFilter && ALERT_COPY[alert.type].filterRelated) {
    const turbidity = c.hub.snapshot(c.siteId).telemetry?.sensors.turbidityNtu ?? null;
    const log: FilterMaintenanceLog = {
      id: `${c.siteId}-f-${Date.now().toString(36)}`,
      siteId: c.siteId,
      date: todayWita(),
      kind: "BERSIHKAN_SARINGAN",
      turbidityBeforeNtu: turbidity,
      turbidityAfterNtu: null,
      by,
      note: `Dari peringatan: ${note}`,
    };
    c.hub.store.filterLogs.unshift(log);
    mirrorDoc("filter_maintenance", log.id, log);
    c.hub.simulateFilterCleaned(c.siteId);
  }
  c.hub.touch(c.siteId);
  return Response.json({ alert });
}
