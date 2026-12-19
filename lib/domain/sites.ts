import type { Bed, ControlConfig, PlantGroup, SiteId, SiteProfile } from "./types";

/**
 * Site and bed profiles. RT 03 dimensions (10 x 20 m, 200 m2) follow the proposal.
 * Bed layout, plant assignment and the RT 09 profile are prototype sample data:
 * replace them with the field survey before the evaluation period.
 */
export const SITES: Record<SiteId, SiteProfile> = {
  rt03: {
    id: "rt03",
    name: "Kebun TOGA Tulip RT 03",
    shortName: "RT 03",
    role: "Demplot utama",
    areaM2: 200,
    plotWidthM: 20,
    plotLengthM: 10,
    tankCapacityL: 500,
    deviceId: "esp32-rt03-01",
    installedOn: "2026-12-06",
  },
  rt09: {
    id: "rt09",
    name: "Kebun TOGA RT 09",
    shortName: "RT 09",
    role: "Titik evaluasi",
    areaM2: 60,
    plotWidthM: 12,
    plotLengthM: 5,
    tankCapacityL: 300,
    deviceId: "esp32-rt09-01",
    installedOn: "2026-12-04",
  },
};

export const SITE_IDS = Object.keys(SITES) as SiteId[];

export function isSiteId(value: string): value is SiteId {
  return value in SITES;
}

export const GROUP_LABEL: Record<PlantGroup, string> = {
  rimpang: "Rimpang",
  herbal: "Herbal daun",
  bunga: "Bunga & rambat",
  sukulen: "Sukulen",
};

export const GROUP_HINT: Record<PlantGroup, string> = {
  rimpang: "Kunyit, temulawak, kencur. Jangan sampai tergenang, rimpang mudah busuk.",
  herbal: "Sereh, kemangi, sirih. Suka tanah lembap merata.",
  bunga: "Bunga telang. Lembap sedang, tahan sedikit kering.",
  sukulen: "Lidah buaya. Siram jarang, tanah harus cepat kering.",
};

export const BEDS: Bed[] = [
  { id: "B1", siteId: "rt03", name: "Bedeng 1", plants: ["Kunyit"], group: "rimpang", areaM2: 15, layout: { x: 1, y: 1, w: 5, h: 3 }, plantedOn: "2026-09-14", hasProbe: true },
  { id: "B2", siteId: "rt03", name: "Bedeng 2", plants: ["Temulawak"], group: "rimpang", areaM2: 15, layout: { x: 7, y: 1, w: 5, h: 3 }, plantedOn: "2026-09-14", hasProbe: true },
  { id: "B3", siteId: "rt03", name: "Bedeng 3", plants: ["Kencur"], group: "rimpang", areaM2: 12, layout: { x: 13, y: 1, w: 4, h: 3 }, plantedOn: "2026-09-21", hasProbe: true },
  { id: "B4", siteId: "rt03", name: "Bedeng 4", plants: ["Bunga telang"], group: "bunga", areaM2: 12, layout: { x: 1, y: 5.5, w: 4, h: 3 }, plantedOn: "2026-10-02", hasProbe: true },
  { id: "B5", siteId: "rt03", name: "Bedeng 5", plants: ["Sereh", "Kemangi"], group: "herbal", areaM2: 15, layout: { x: 6, y: 5.5, w: 5, h: 3 }, plantedOn: "2026-10-02", hasProbe: true },
  { id: "B6", siteId: "rt03", name: "Bedeng 6", plants: ["Lidah buaya"], group: "sukulen", areaM2: 9, layout: { x: 12, y: 5.5, w: 3, h: 3 }, plantedOn: "2026-10-10", hasProbe: true },

  { id: "B1", siteId: "rt09", name: "Bedeng 1", plants: ["Kunyit"], group: "rimpang", areaM2: 8, layout: { x: 0.5, y: 0.5, w: 4, h: 2 }, plantedOn: "2026-10-20", hasProbe: true },
  { id: "B2", siteId: "rt09", name: "Bedeng 2", plants: ["Sirih"], group: "herbal", areaM2: 6, layout: { x: 5, y: 0.5, w: 3, h: 2 }, plantedOn: "2026-10-20", hasProbe: true },
  { id: "B3", siteId: "rt09", name: "Bedeng 3", plants: ["Bunga telang"], group: "bunga", areaM2: 6, layout: { x: 0.5, y: 3, w: 3, h: 1.5 }, plantedOn: "2026-10-27", hasProbe: true },
  { id: "B4", siteId: "rt09", name: "Bedeng 4", plants: ["Kemangi", "Sereh"], group: "herbal", areaM2: 6, layout: { x: 4, y: 3, w: 4, h: 1.5 }, plantedOn: "2026-10-27", hasProbe: true },
];

export function bedsForSite(siteId: SiteId): Bed[] {
  return BEDS.filter((b) => b.siteId === siteId);
}

/** Where the tank + filter sit on the plot map (metres). */
export const TANK_LAYOUT: Record<SiteId, { x: number; y: number; w: number; h: number }> = {
  rt03: { x: 16.5, y: 5.5, w: 2.5, h: 3 },
  rt09: { x: 9, y: 0.5, w: 2.5, h: 2 },
};

export const DEFAULT_CONFIG: ControlConfig = {
  tankMinSafePct: 20,
  groups: {
    rimpang: { minPct: 45, maxPct: 70 },
    herbal: { minPct: 50, maxPct: 75 },
    bunga: { minPct: 40, maxPct: 70 },
    sukulen: { minPct: 20, maxPct: 40 },
  },
  schedule: [
    { id: "s1", time: "06:00", durationMin: 10, enabled: true },
    { id: "s2", time: "16:30", durationMin: 10, enabled: true },
  ],
};

export const MAX_SCHEDULE_SLOTS = 4;
