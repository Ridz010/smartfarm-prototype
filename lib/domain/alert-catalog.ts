import type { AlertSeverity, AlertType } from "./types";

export interface AlertCopy {
  severity: AlertSeverity;
  title: string;
  /** What the kader should do, in the order they should do it. */
  steps: string[];
  /** Filter-related alerts can be closed together with a filter maintenance entry. */
  filterRelated?: boolean;
}

export const ALERT_COPY: Record<AlertType, AlertCopy> = {
  TANK_LOW: {
    severity: "KRITIS",
    title: "Tandon rendah, pompa dikunci otomatis",
    steps: [
      "Periksa pompa sungai dan pipa masuk ke tandon.",
      "Periksa saringan awal, bersihkan jika tersumbat lumpur.",
      "Pompa siram terbuka sendiri setelah tandon terisi di atas batas aman.",
    ],
  },
  DEVICE_OFFLINE: {
    severity: "KRITIS",
    title: "ESP32 tidak terhubung lebih dari 15 menit",
    steps: [
      "Alat tetap menyiram memakai aturan terakhir yang tersimpan (mode lokal).",
      "Cek lampu indikator dan daya di kotak panel.",
      "Jika sinyal hilang, pindahkan modem atau antena ke tempat lebih tinggi.",
    ],
  },
  POWER_FAULT: {
    severity: "KRITIS",
    title: "Gangguan listrik, pompa dikunci",
    steps: [
      "Jangan menyalakan pompa secara paksa.",
      "Periksa sambungan kabel, sekring, dan tegangan aki di kotak panel.",
      "Hubungi tim teknis jika tegangan tidak kembali normal.",
    ],
  },
  POWER_DROP: {
    severity: "PERINGATAN",
    title: "Tegangan listrik turun",
    steps: [
      "Hindari menyalakan pompa manual sampai tegangan normal.",
      "Periksa pengisian aki atau panel surya.",
    ],
  },
  WATER_TURBID: {
    severity: "PERINGATAN",
    title: "Air keruh, saringan perlu dicek",
    steps: [
      "Periksa saringan awal dan pasokan sungai sebelum mereset pompa.",
      "Bilas atau ganti media saringan jika berlumpur.",
      "Catat perawatan saringan setelah selesai.",
    ],
    filterRelated: true,
  },
  WATER_PH: {
    severity: "PERINGATAN",
    title: "pH air di luar batas wajar",
    steps: [
      "Ambil sampel air tandon dan cek ulang dengan kertas pH.",
      "Periksa apakah ada limbah atau air hujan asam masuk ke pipa sedot di sungai.",
      "Kuras sebagian tandon jika pH tetap di luar 6,0 sampai 7,8.",
    ],
    filterRelated: true,
  },
  SOIL_DRY: {
    severity: "PERINGATAN",
    title: "Tanah bedeng terlalu kering",
    steps: [
      "Lihat apakah katup bedeng terbuka saat jadwal siram.",
      "Periksa selang atau nozel yang tersumbat.",
      "Jika sensor tertutup tanah kering, tancapkan ulang lebih dalam.",
    ],
  },
  SOIL_WET: {
    severity: "PERINGATAN",
    title: "Tanah bedeng terlalu basah",
    steps: [
      "Periksa saluran pembuangan air di sekitar bedeng.",
      "Jika habis hujan, biarkan mode otomatis menunda penyiraman.",
      "Untuk rimpang, cek pangkal tanaman dari tanda busuk.",
    ],
  },
};

export const SEVERITY_LABEL: Record<AlertSeverity, string> = {
  KRITIS: "Kritis",
  PERINGATAN: "Peringatan",
};
