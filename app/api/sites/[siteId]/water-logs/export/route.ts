import { SITES } from "@/lib/domain/sites";
import { siteContext } from "@/server/api";

const HEADERS = [
  "tanggal", "fase", "bedeng", "luas_m2", "liter_air", "liter_per_m2", "siklus_rencana", "siklus_aktual",
  "menit_kerja_manual", "kelembapan_tanah_pct", "hujan", "ph_air", "kekeruhan_ntu", "gangguan", "tindakan_kader",
];

/** Excel in Indonesian locale splits on ";" and needs a BOM to read UTF-8. */
function cell(v: string | number | boolean): string {
  const s = typeof v === "boolean" ? (v ? "Ya" : "Tidak") : typeof v === "number" ? String(v).replace(".", ",") : v;
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export async function GET(req: Request, ctx: RouteContext<"/api/sites/[siteId]/water-logs/export">) {
  const c = await siteContext(ctx.params);
  if (c instanceof Response) return c;
  const url = new URL(req.url);
  const phase = url.searchParams.get("phase");
  const bed = url.searchParams.get("bed");
  const { store } = c.hub;
  const rows = store
    .bySite(store.waterLogs, c.siteId)
    .filter((l) => (phase === "AWAL" || phase === "PASCA" ? l.phase === phase : true))
    .filter((l) => (bed ? l.bedId === bed : true))
    .sort((a, b) => a.date.localeCompare(b.date) || a.bedId.localeCompare(b.bedId));

  const lines = [HEADERS.join(";")];
  for (const l of rows) {
    lines.push(
      [
        l.date, l.phase === "AWAL" ? "14 hari awal" : "14 hari pascainstalasi", l.bedId, l.areaM2, l.liters,
        Math.round((l.liters / l.areaM2) * 100) / 100, l.cyclesPlanned, l.cyclesActual, l.manualMinutes,
        l.soilMoistureAvgPct, l.rained, l.waterPh, l.turbidityNtu, l.disruption, l.action,
      ].map(cell).join(";"),
    );
  }
  if (store.demoData) lines.push("", "CATATAN: berisi data contoh simulasi, bukan pengukuran lapangan.");

  const name = `log-air-${SITES[c.siteId].shortName.replace(" ", "")}${phase ? `-${phase.toLowerCase()}` : ""}.csv`;
  return new Response("\uFEFF" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${name}"`,
    },
  });
}
