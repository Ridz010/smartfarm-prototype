import "server-only";
import { bedsForSite, DEFAULT_CONFIG, SITES } from "@/lib/domain/sites";
import type {
  Alert,
  BedCareLog,
  DailyWaterLog,
  FilterMaintenanceLog,
  HarvestLog,
  SiteId,
} from "@/lib/domain/types";

/**
 * DEMO DATA. Generated so the prototype has something to show before the
 * field team starts logging. Every screen that shows it carries a "Data contoh"
 * label; disable with SEED_DEMO_DATA=false once real logs exist.
 * A seeded PRNG keeps the numbers stable between restarts, so screenshots and
 * CSV exports used in reports do not change every time the server reloads.
 */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const KADER: Record<SiteId, string[]> = {
  rt03: ["Kader A", "Kader B"],
  rt09: ["Kader C", "Kader D"],
};

export function seedWaterLogs(siteId: SiteId, today: string): DailyWaterLog[] {
  const site = SITES[siteId];
  const beds = bedsForSite(siteId);
  const rand = mulberry32(siteId === "rt03" ? 303 : 909);
  const logs: DailyWaterLog[] = [];

  for (let offset = -14; offset < 14; offset++) {
    const date = addDays(site.installedOn, offset);
    if (date >= today) break;
    const phase = offset < 0 ? "AWAL" : "PASCA";
    const rained = rand() < 0.22;
    const ph = 6.6 + rand() * 0.5;
    const ntu = phase === "AWAL" ? 14 + rand() * 18 : 4 + rand() * 7;

    for (const bed of beds) {
      const groupFactor = bed.group === "sukulen" ? 0.35 : bed.group === "rimpang" ? 1 : 0.9;
      // Before installation: watering by bucket/hose, twice a day, generous and uneven.
      // After: valves stop at the target band and skip after rain.
      const base = phase === "AWAL" ? 5.4 : 4.85;
      const rainCut = rained ? (phase === "AWAL" ? 0.85 : 0.6) : 1;
      const lPerM2 = base * groupFactor * rainCut * (0.88 + rand() * 0.24);
      const cyclesPlanned = 2;
      const missed = phase === "PASCA" ? (rand() < 0.06 ? 1 : 0) : rand() < 0.2 ? 1 : 0;
      const skippedForRain = phase === "PASCA" && rained ? 1 : 0;
      const cyclesActual = Math.max(0, cyclesPlanned - missed - skippedForRain);
      const disruption =
        missed && phase === "PASCA"
          ? siteId === "rt09"
            ? "Sinyal putus, siram jalan mode lokal"
            : "Tandon rendah, pompa terkunci"
          : missed
            ? "Kader berhalangan"
            : "";
      logs.push({
        id: `${siteId}-${date}-${bed.id}`,
        siteId,
        date,
        phase,
        bedId: bed.id,
        areaM2: bed.areaM2,
        liters: Math.round(lPerM2 * bed.areaM2),
        cyclesPlanned,
        // A cycle skipped because it rained counts as achieved: the rule did its job.
        cyclesActual: cyclesActual + skippedForRain,
        manualMinutes: phase === "AWAL" ? Math.round(bed.areaM2 * (1.6 + rand())) : Math.round(rand() * 4),
        soilMoistureAvgPct: Math.round(
          (phase === "AWAL" ? 44 + rand() * 26 : 52 + rand() * 12) * (bed.group === "sukulen" ? 0.55 : 1),
        ),
        rained,
        waterPh: Math.round(ph * 100) / 100,
        turbidityNtu: Math.round(ntu * 10) / 10,
        disruption,
        action: disruption ? (phase === "PASCA" ? "Dicek kader, sistem normal kembali" : "Disiram sore hari") : "",
      });
    }
  }
  return logs;
}

export function seedFilterLogs(siteId: SiteId): FilterMaintenanceLog[] {
  const site = SITES[siteId];
  const [k1, k2] = KADER[siteId];
  return [
    { id: `${siteId}-f1`, siteId, date: addDays(site.installedOn, -1), kind: "GANTI_MEDIA", turbidityBeforeNtu: 31.2, turbidityAfterNtu: 6.1, by: k1, note: "Pasang media pasir silika dan ijuk baru saat instalasi." },
    { id: `${siteId}-f2`, siteId, date: addDays(site.installedOn, 5), kind: "BERSIHKAN_SARINGAN", turbidityBeforeNtu: 12.8, turbidityAfterNtu: 5.4, by: k2, note: "Lumpur menumpuk setelah hujan deras." },
    { id: `${siteId}-f3`, siteId, date: addDays(site.installedOn, 11), kind: "CEK_INTAKE", turbidityBeforeNtu: null, turbidityAfterNtu: null, by: k1, note: "Pipa sedot di sungai aman, aliran mulai turun." },
  ];
}

export function seedCareLogs(siteId: SiteId): BedCareLog[] {
  const site = SITES[siteId];
  const beds = bedsForSite(siteId);
  const [k1, k2] = KADER[siteId];
  const kinds: BedCareLog["kind"][] = ["PENYIANGAN", "PUPUK", "HAMA", "PANGKAS"];
  const notes: Record<BedCareLog["kind"], string> = {
    PENYIANGAN: "Cabut rumput di sela tanaman.",
    PUPUK: "Pupuk kandang 2 kg per bedeng.",
    HAMA: "Ada ulat di daun, diambil manual.",
    PANGKAS: "Pangkas daun tua dan sulur yang menjalar.",
    SIRAM_MANUAL: "",
    LAINNYA: "",
  };
  return beds.flatMap((bed, i) => {
    const kind = kinds[i % kinds.length];
    return [
      { id: `${siteId}-${bed.id}-c1`, siteId, bedId: bed.id, date: addDays(site.installedOn, 2 + i), kind, note: notes[kind], by: i % 2 ? k2 : k1 },
      { id: `${siteId}-${bed.id}-c2`, siteId, bedId: bed.id, date: addDays(site.installedOn, 9 + (i % 3)), kind: "PENYIANGAN", note: notes.PENYIANGAN, by: i % 2 ? k1 : k2 },
    ];
  });
}

export function seedHarvestLogs(siteId: SiteId): HarvestLog[] {
  const site = SITES[siteId];
  const [k1, k2] = KADER[siteId];
  if (siteId === "rt03") {
    return [
      { id: "rt03-h1", siteId, bedId: "B4", date: addDays(site.installedOn, 3), plant: "Bunga telang", part: "BUNGA", weightKg: 0.35, quality: "BAIK", note: "Dikeringkan untuk teh.", by: k1 },
      { id: "rt03-h2", siteId, bedId: "B5", date: addDays(site.installedOn, 6), plant: "Sereh", part: "BATANG", weightKg: 1.8, quality: "BAIK", note: "", by: k2 },
      { id: "rt03-h3", siteId, bedId: "B4", date: addDays(site.installedOn, 10), plant: "Bunga telang", part: "BUNGA", weightKg: 0.42, quality: "BAIK", note: "", by: k1 },
      { id: "rt03-h4", siteId, bedId: "B5", date: addDays(site.installedOn, 12), plant: "Kemangi", part: "DAUN", weightKg: 0.6, quality: "CUKUP", note: "Sebagian daun berlubang.", by: k2 },
    ];
  }
  return [
    { id: "rt09-h1", siteId, bedId: "B2", date: addDays(site.installedOn, 7), plant: "Sirih", part: "DAUN", weightKg: 0.25, quality: "BAIK", note: "", by: k1 },
  ];
}

export function seedResolvedAlerts(siteId: SiteId): Alert[] {
  const site = SITES[siteId];
  const [k1] = KADER[siteId];
  const at = (days: number, hm: string) => `${addDays(site.installedOn, days)}T${hm}:00+08:00`;
  return [
    {
      id: `${siteId}-a-old1`, siteId, type: "WATER_TURBID", severity: "PERINGATAN",
      title: "Air keruh, saringan perlu dicek", detail: "Kekeruhan 12,8 NTU (batas 10 NTU).",
      openedAt: at(5, "07:10"), conditionActive: false, resolvedAt: at(5, "09:40"), resolvedBy: k1,
      resolutionNote: "Saringan dibilas, kekeruhan turun ke 5,4 NTU.",
    },
    {
      id: `${siteId}-a-old2`, siteId, type: "TANK_LOW", severity: "KRITIS",
      title: "Tandon rendah, pompa dikunci otomatis", detail: `Level tandon 19% (batas aman ${DEFAULT_CONFIG.tankMinSafePct}%).`,
      openedAt: at(8, "15:05"), conditionActive: false, resolvedAt: at(8, "17:30"), resolvedBy: k1,
      resolutionNote: "Pompa sungai tersumbat daun, sudah dibersihkan.",
    },
  ];
}

/** Hourly litres for the part of today that passed before the server started (demo only). */
export function seedHourlyToday(currentHour: number, siteId: SiteId): number[] {
  const rand = mulberry32(siteId === "rt03" ? 7 : 9);
  const hours = Array.from({ length: 24 }, () => 0);
  for (let h = 0; h < currentHour; h++) {
    const morning = h === 6 ? 38 : h === 7 ? 9 : 0;
    const afternoon = h === 16 ? 35 : h === 17 ? 8 : 0;
    const topUp = h >= 11 && h <= 14 && rand() < 0.35 ? 6 + rand() * 8 : 0;
    const scale = siteId === "rt09" ? 0.45 : 1;
    hours[h] = Math.round((morning + afternoon + topUp) * scale * (0.9 + rand() * 0.2));
  }
  return hours;
}
