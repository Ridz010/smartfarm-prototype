import type { FilterMaintenanceLog } from "@/lib/domain/types";
import { cleanText, forbidObserver, isIsoDate, jsonError, readJson, roleOf, siteContext } from "@/server/api";
import { mirrorDoc } from "@/server/firebase/firebase-service";

const KINDS: FilterMaintenanceLog["kind"][] = ["BERSIHKAN_SARINGAN", "GANTI_MEDIA", "KURAS_TANDON", "CEK_INTAKE"];
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v < 1000 ? v : null);

export async function POST(req: Request, ctx: RouteContext<"/api/sites/[siteId]/filter-logs">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const denied = forbidObserver(roleOf(req));
  if (denied) return denied;

  const b = await readJson<Record<string, unknown>>(req);
  if (!b || !isIsoDate(b.date) || !KINDS.includes(b.kind as FilterMaintenanceLog["kind"])) {
    return jsonError(400, "Tanggal dan jenis perawatan wajib diisi.", "INVALID");
  }
  const by = cleanText(b.by, 60);
  if (!by) return jsonError(400, "Nama kader wajib diisi.", "INVALID");

  const log: FilterMaintenanceLog = {
    id: `${c.siteId}-f-${Date.now().toString(36)}`,
    siteId: c.siteId,
    date: b.date,
    kind: b.kind as FilterMaintenanceLog["kind"],
    turbidityBeforeNtu: num(b.turbidityBeforeNtu),
    turbidityAfterNtu: num(b.turbidityAfterNtu),
    by,
    note: cleanText(b.note),
  };
  c.hub.store.filterLogs.unshift(log);
  mirrorDoc("filter_maintenance", log.id, log);
  if (log.kind === "BERSIHKAN_SARINGAN" || log.kind === "GANTI_MEDIA") c.hub.simulateFilterCleaned(c.siteId);
  c.hub.touch(c.siteId);
  return Response.json({ log }, { status: 201 });
}
