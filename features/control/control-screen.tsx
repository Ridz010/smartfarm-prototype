"use client";

import { TbShieldLock } from "react-icons/tb";
import { Panel, PanelTitle } from "@/components/common/panel";
import { StatusBadge } from "@/components/common/status";
import { TANK_REARM_MARGIN_PCT } from "@/lib/domain/safety";
import { POWER_LABEL, powerLevel, tankLevel } from "@/lib/domain/status";
import { fmt } from "@/lib/format";
import { useLive } from "../live/live-provider";
import { LiveGate } from "../live/live-gate";
import { PageHeader } from "../shell/page-header";
import { ModeCard, PumpCard } from "./pump-controls";
import { pumpView } from "./pump-state";
import { ThresholdForm } from "./threshold-form";

/** Explains the interlock in kader terms and shows the two inputs it watches. */
function InterlockCard() {
  const { snapshot } = useLive();
  if (!snapshot) return null;
  const t = snapshot.telemetry;
  const pump = pumpView(snapshot);
  const minSafe = snapshot.config.tankMinSafePct;
  const tl = tankLevel(t?.sensors.waterLevelPct, minSafe);
  const pl = powerLevel(t?.power.status);

  return (
    <Panel aria-labelledby="lock-title" className={pump.locked ? "border-danger/40" : undefined}>
      <PanelTitle
        id="lock-title"
        icon={TbShieldLock}
        title="Kunci pengaman pompa"
        action={<StatusBadge size="sm" level={pump.locked ? "bahaya" : "aman"} label={pump.locked ? "Terkunci" : "Siap"} />}
      />
      <ul className="mt-4 flex flex-col gap-2 text-sm">
        <li className="flex items-center justify-between gap-2 rounded-lg bg-secondary px-3 py-2.5">
          <span>Air tandon</span>
          <span className="flex items-center gap-2">
            <span className="num font-semibold">
              {t ? `${fmt(t.sensors.waterLevelPct, 0)}%` : "–"} <span className="font-normal text-muted-foreground">/ batas {minSafe}%</span>
            </span>
            <StatusBadge size="sm" level={tl} />
          </span>
        </li>
        <li className="flex items-center justify-between gap-2 rounded-lg bg-secondary px-3 py-2.5">
          <span>Listrik</span>
          <span className="flex items-center gap-2">
            <span className="num font-semibold">{t ? `${fmt(t.power.voltageV, 1)} V` : "–"}</span>
            <StatusBadge size="sm" level={pl} label={t ? POWER_LABEL[t.power.status] : undefined} />
          </span>
        </li>
      </ul>
      {pump.locked && pump.lockMessage && <p className="mt-3 text-sm font-medium text-danger">{pump.lockMessage}</p>}
      <details className="mt-3 text-sm">
        <summary className="min-h-11 py-2 font-medium text-primary">Bagaimana kunci ini bekerja?</summary>
        <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
          <li>Tombol di dasbor dimatikan saat tandon rendah atau listrik terganggu.</li>
          <li>Server menolak perintah menyalakan pompa jika kondisi itu terjadi.</li>
          <li>
            Alat di kebun memeriksa lagi sendiri, jadi pompa tetap aman walau internet putus. Kunci dibuka setelah air naik{" "}
            {TANK_REARM_MARGIN_PCT}% di atas batas.
          </li>
        </ol>
      </details>
    </Panel>
  );
}

export function ControlScreen() {
  return (
    <>
      <PageHeader
        title="Siram & pompa"
        description="Nyalakan pompa, pilih siram otomatis atau manual, dan atur jadwal. Pengaturan tetap tersimpan di alat walau sinyal hilang."
      />
      <LiveGate>
        <div className="grid items-start gap-3 lg:grid-cols-12">
          <div className="flex min-w-0 flex-col gap-3 lg:sticky lg:top-4 lg:col-span-4">
            <PumpCard large />
            <ModeCard />
            <InterlockCard />
          </div>
          <div className="min-w-0 lg:col-span-8">
            <ThresholdForm />
          </div>
        </div>
      </LiveGate>
    </>
  );
}
