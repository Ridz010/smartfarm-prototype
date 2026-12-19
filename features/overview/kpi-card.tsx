"use client";

import Link from "next/link";
import { TbTargetArrow } from "react-icons/tb";
import { ErrorState, Panel, PanelSkeleton, PanelTitle } from "@/components/common/panel";
import { KPI_TARGET } from "@/lib/domain/metrics";
import { fmt } from "@/lib/format";
import { computeKpi, TargetMeter, useWaterLogs } from "../analytics/kpi";
import { useLive } from "../live/live-provider";

export function KpiCard() {
  const { siteId } = useLive();
  const { data, error, loading, reload } = useWaterLogs();
  if (loading && !data) return <PanelSkeleton lines={4} />;
  if (error) {
    return (
      <Panel>
        <ErrorState message={error} onRetry={reload} className="py-6" />
      </Panel>
    );
  }
  if (!data) return null;
  const kpi = computeKpi(data.logs);

  return (
    <Panel aria-labelledby="kpi-title">
      <PanelTitle
        id="kpi-title"
        icon={TbTargetArrow}
        title="Target program"
        hint="14 hari awal dibanding 14 hari pascainstalasi"
        action={data.demoData ? <span className="rounded-md bg-warn-soft px-2 py-1 text-xs font-medium text-warn">Data contoh</span> : undefined}
      />
      <div className="mt-4 grid gap-5 sm:grid-cols-2">
        <TargetMeter
          label="Penghematan air"
          value={kpi.efficiency}
          target={KPI_TARGET.efficiencyPct}
          max={30}
          caption={
            kpi.before.days && kpi.after.days
              ? `${fmt(kpi.before.litersPerM2PerDay, 2)} → ${fmt(kpi.after.litersPerM2PerDay, 2)} L/m² per hari`
              : "Butuh log 14 hari awal dan pascainstalasi"
          }
        />
        <TargetMeter
          label="Siklus siram tercapai"
          value={kpi.cycles}
          target={KPI_TARGET.cycleAchievementPct}
          max={100}
          caption={kpi.after.cyclesPlanned ? `${fmt(kpi.after.cyclesActual)} dari ${fmt(kpi.after.cyclesPlanned)} siklus terjadwal` : undefined}
        />
      </div>
      <Link
        href={`/${siteId}/analitik`}
        className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Lihat grafik dan log harian
      </Link>
    </Panel>
  );
}
