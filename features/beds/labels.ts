import type { BedCareLog, HarvestLog } from "@/lib/domain/types";

export const CARE_LABEL: Record<BedCareLog["kind"], string> = {
  SIRAM_MANUAL: "Siram manual",
  PUPUK: "Pemupukan",
  PENYIANGAN: "Penyiangan",
  HAMA: "Pengendalian hama",
  PANGKAS: "Pemangkasan",
  LAINNYA: "Lainnya",
};

export const PART_LABEL: Record<HarvestLog["part"], string> = {
  RIMPANG: "Rimpang",
  DAUN: "Daun",
  BUNGA: "Bunga",
  BATANG: "Batang",
  LAINNYA: "Lainnya",
};

export const QUALITY_LABEL: Record<HarvestLog["quality"], string> = {
  BAIK: "Baik",
  CUKUP: "Cukup",
  KURANG: "Kurang",
};
