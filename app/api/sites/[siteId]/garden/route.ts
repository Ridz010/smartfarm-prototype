import { bedsForSite } from "@/lib/domain/sites";
import type { BedCareLog, HarvestLog } from "@/lib/domain/types";
import { cleanText, forbidObserver, isIsoDate, jsonError, readJson, roleOf, siteContext } from "@/server/api";
import { mirrorDoc } from "@/server/firebase/firebase-service";

const CARE: BedCareLog["kind"][] = ["SIRAM_MANUAL", "PUPUK", "PENYIANGAN", "HAMA", "PANGKAS", "LAINNYA"];
const PARTS: HarvestLog["part"][] = ["RIMPANG", "DAUN", "BUNGA", "BATANG", "LAINNYA"];
const QUALITY: HarvestLog["quality"][] = ["BAIK", "CUKUP", "KURANG"];

export async function GET(_req: Request, ctx: RouteContext<"/api/sites/[siteId]/garden">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const { store } = c.hub;
  const byDateDesc = <T extends { date: string }>(a: T, b: T) => b.date.localeCompare(a.date);
  return Response.json({
    care: store.bySite(store.careLogs, c.siteId).sort(byDateDesc),
    harvest: store.bySite(store.harvestLogs, c.siteId).sort(byDateDesc),
    demoData: store.demoData,
  });
}

/** Body: { type: "care", ... } or { type: "harvest", ... } */
export async function POST(req: Request, ctx: RouteContext<"/api/sites/[siteId]/garden">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const denied = forbidObserver(roleOf(req));
  if (denied) return denied;

  const b = await readJson<Record<string, unknown>>(req);
  const bed = bedsForSite(c.siteId).find((x) => x.id === b?.bedId);
  if (!b || !bed) return jsonError(400, "Pilih bedeng yang valid.", "INVALID");
  if (!isIsoDate(b.date)) return jsonError(400, "Tanggal wajib diisi.", "INVALID");
  const by = cleanText(b.by, 60);
  if (!by) return jsonError(400, "Nama kader wajib diisi.", "INVALID");
  const id = `${c.siteId}-${bed.id}-${Date.now().toString(36)}`;

  if (b.type === "care") {
    if (!CARE.includes(b.kind as BedCareLog["kind"])) return jsonError(400, "Jenis perawatan tidak dikenal.", "INVALID");
    const log: BedCareLog = { id, siteId: c.siteId, bedId: bed.id, date: b.date, kind: b.kind as BedCareLog["kind"], note: cleanText(b.note), by };
    c.hub.store.careLogs.unshift(log);
    mirrorDoc("bed_care_logs", id, log);
    return Response.json({ log }, { status: 201 });
  }

  if (b.type === "harvest") {
    const weight = typeof b.weightKg === "number" ? b.weightKg : Number.NaN;
    if (!(weight > 0 && weight <= 500)) return jsonError(400, "Bobot panen harus di antara 0 dan 500 kg.", "INVALID");
    if (!PARTS.includes(b.part as HarvestLog["part"]) || !QUALITY.includes(b.quality as HarvestLog["quality"])) {
      return jsonError(400, "Bagian dan kualitas panen wajib dipilih.", "INVALID");
    }
    const plant = cleanText(b.plant, 60) || bed.plants[0];
    const log: HarvestLog = {
      id, siteId: c.siteId, bedId: bed.id, date: b.date, plant,
      part: b.part as HarvestLog["part"], weightKg: Math.round(weight * 100) / 100,
      quality: b.quality as HarvestLog["quality"], note: cleanText(b.note), by,
    };
    c.hub.store.harvestLogs.unshift(log);
    mirrorDoc("harvest_logs", id, log);
    return Response.json({ log }, { status: 201 });
  }

  return jsonError(400, "Jenis catatan harus care atau harvest.", "INVALID");
}
