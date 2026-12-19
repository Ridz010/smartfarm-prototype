"use client";

import Link from "next/link";
import { Freshness } from "@/components/common/freshness";
import { Panel, PanelTitle } from "@/components/common/panel";
import { StatusBadge } from "@/components/common/status";
import {
  airTempLevel,
  connectionLevel,
  phLevel,
  POWER_LABEL,
  powerLevel,
  turbidityLevel,
  type Level,
} from "@/lib/domain/status";
import { fmt } from "@/lib/format";
import { useLive } from "../live/live-provider";

interface Row {
  label: string;
  /** The reading in everyday words first; the technical figure stays as a quiet second line. */
  detail: React.ReactNode;
  level: Level;
  word: string;
}

/**
 * Everything else the device reports, as one readable list instead of six cards:
 * a kader scans down the right-hand column and only stops at a non-green word.
 */
export function ConditionsList() {
  const { snapshot, clockOffsetMs } = useLive();
  if (!snapshot) return null;
  const t = snapshot.telemetry;
  const s = t?.sensors;
  const dev = snapshot.device.status;

  const temp = airTempLevel(s?.airTempC);
  const ph = phLevel(s?.waterPh);
  const turb = turbidityLevel(s?.turbidityNtu);
  const rh = s?.airHumidityPct ?? null;

  const rows: Row[] = [
    {
      label: "Sambungan alat",
      detail: <Freshness iso={snapshot.device.lastSeenAt} clockOffsetMs={clockOffsetMs} prefix="Kabar terakhir" />,
      level: connectionLevel(dev),
      word: dev === "ONLINE" ? "Terhubung" : dev === "DEGRADED" ? "Sinyal lemah" : "Terputus",
    },
    {
      label: "Listrik",
      detail: t ? `${fmt(t.power.voltageV, 1)} volt` : "Tidak ada data",
      level: powerLevel(t?.power.status),
      word: t ? POWER_LABEL[t.power.status] : "Tidak ada data",
    },
    {
      label: "Suhu udara",
      detail: s ? `${fmt(s.airTempC, 1)} °C` : "Tidak ada data",
      level: temp,
      word: temp === "aman" ? "Wajar" : temp === "idle" ? "Tidak ada data" : "Panas",
    },
    {
      label: "Kelembapan udara",
      detail: rh === null ? "Tidak ada data" : `${fmt(rh, 0)}%`,
      level: rh === null ? "idle" : "aman",
      word: rh === null ? "Tidak ada data" : rh < 50 ? "Kering" : rh > 90 ? "Sangat lembap" : "Wajar",
    },
    {
      label: "Kejernihan air",
      detail: s ? `${fmt(s.turbidityNtu, 1)} NTU (wajar di bawah 10)` : "Tidak ada data",
      level: turb,
      word: turb === "aman" ? "Jernih" : turb === "cek" ? "Agak keruh" : turb === "bahaya" ? "Keruh" : "Tidak ada data",
    },
    {
      label: "Keasaman air (pH)",
      detail: s ? `pH ${fmt(s.waterPh, 1)} (wajar 6,0 sampai 7,8)` : "Tidak ada data",
      level: ph,
      word: ph === "aman" ? "Wajar" : ph === "idle" ? "Tidak ada data" : "Di luar batas",
    },
  ];

  const waterIssue = (turb === "cek" || turb === "bahaya" || ph === "cek" || ph === "bahaya");

  return (
    <Panel aria-labelledby="cond-title" className="flex flex-col">
      <PanelTitle id="cond-title" title="Kondisi lainnya" hint="Dibaca otomatis oleh alat di kebun" />
      <ul className="mt-3 divide-y divide-border">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-3 py-3">
            <div className="min-w-0">
              <p className="font-medium">{r.label}</p>
              <p className="num text-sm text-muted-foreground">{r.detail}</p>
            </div>
            <StatusBadge size="sm" level={r.level} label={r.word} />
          </li>
        ))}
      </ul>
      {waterIssue && (
        <Link
          href={`/${snapshot.site.id}/analitik#perawatan-saringan`}
          className="mt-1 inline-flex min-h-11 items-center font-medium text-primary underline underline-offset-4"
        >
          Sudah membersihkan saringan? Catat di sini
        </Link>
      )}
      {dev === "OFFLINE" && (
        <p className="mt-2 text-sm">Alat tetap menyiram memakai jadwal terakhir yang tersimpan di dalamnya.</p>
      )}
    </Panel>
  );
}
