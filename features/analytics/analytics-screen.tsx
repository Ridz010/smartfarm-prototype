"use client";

import { TbChartBar, TbClockHour4, TbDroplets, TbFilter, TbPlant2, TbTable, TbTargetArrow } from "react-icons/tb";
import { EmptyState, ErrorState, Panel, PanelSkeleton, PanelTitle } from "@/components/common/panel";
import { dailySeries, KPI_TARGET } from "@/lib/domain/metrics";
import { fmt } from "@/lib/format";
import { useLive } from "../live/live-provider";
import { PageHeader } from "../shell/page-header";
import { ChartLegend, CycleChart, PHASE_COLOR, PHASE_LABEL, SoilTrendChart, WaterUseChart } from "./charts";
import { FilterLogSection } from "./filter-log";
import { computeKpi, TargetMeter, useWaterLogs } from "./kpi";
import { WaterLogTable } from "./water-log-table";

function Comparison({ label, before, after, unit, digits = 0, showChange = true }: { label: string; before: number; after: number; unit: string; digits?: number; showChange?: boolean }) {
  const change = showChange && before > 0 ? ((after - before) / before) * 100 : null;
  return (
    <div className="rounded-lg bg-secondary p-3">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="num mt-1 flex items-baseline gap-2">
        <span className="text-sm" style={{ color: PHASE_COLOR.AWAL }}>{fmt(before, digits)}</span>
        <span aria-hidden className="text-muted-foreground">→</span>
        <span className="font-medium text-2xl">{fmt(after, digits)}</span>
        <span className="text-sm text-muted-foreground">{unit}</span>
      </p>
      {change !== null && (
        <p className="num text-xs text-muted-foreground">
          {change <= 0 ? "turun" : "naik"} {fmt(Math.abs(change), 0)}%
        </p>
      )}
    </div>
  );
}

export function AnalyticsScreen() {
  const { snapshot, siteId } = useLive();
  const { data, error, loading, reload } = useWaterLogs();

  const header = (
    <PageHeader
      title="Laporan pemakaian air"
      description="Berapa air yang dihemat: 14 hari sebelum dan 14 hari sesudah siram otomatis dipasang."
    />
  );

  if (loading && !data) {
    return (
      <>
        {header}
        <div className="grid gap-3 lg:grid-cols-2">
          <PanelSkeleton lines={4} />
          <PanelSkeleton lines={4} />
          <PanelSkeleton className="lg:col-span-2" lines={6} />
        </div>
      </>
    );
  }
  if (error || !data) {
    return (
      <>
        {header}
        <Panel>
          <ErrorState message={error ?? "Data log tidak tersedia."} onRetry={reload} />
        </Panel>
      </>
    );
  }

  const kpi = computeKpi(data.logs);
  const series = dailySeries(data.logs);
  const beds = snapshot?.beds ?? [];
  const installedOn = snapshot?.site.installedOn ?? "";
  const hasBoth = kpi.before.days > 0 && kpi.after.days > 0;
  const demo = data.demoData && (
    <span className="rounded-md bg-warn-soft px-2 py-1 text-xs font-medium text-warn">Data contoh</span>
  );

  return (
    <>
      {header}
      <div className="grid items-start gap-3 lg:grid-cols-12">
        <Panel className="lg:col-span-5" aria-labelledby="kpi-a">
          <PanelTitle id="kpi-a" icon={TbTargetArrow} title="Capaian target" action={demo || undefined} />
          <div className="mt-4 flex flex-col gap-5">
            <TargetMeter
              label="Penghematan air"
              value={kpi.efficiency}
              target={KPI_TARGET.efficiencyPct}
              max={30}
              caption="Seberapa jauh air per m² bedeng berkurang dibanding 14 hari sebelum alat dipasang. Rumus lengkap ada di README."
            />
            <TargetMeter
              label="Jadwal siram yang terlaksana"
              value={kpi.cycles}
              target={KPI_TARGET.cycleAchievementPct}
              max={100}
              caption="Dari semua jadwal siram 14 hari terakhir, berapa yang benar-benar berjalan. Jadwal yang dilewati karena hujan tetap dihitung berjalan."
            />
          </div>
        </Panel>

        <Panel className="lg:col-span-7" aria-labelledby="cmp-title">
          <PanelTitle id="cmp-title" icon={TbChartBar} title="Sebelum dan sesudah" hint={`${PHASE_LABEL.AWAL} → ${PHASE_LABEL.PASCA}`} />
          {hasBoth ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Comparison label="Air per m² per hari" before={kpi.before.litersPerM2PerDay} after={kpi.after.litersPerM2PerDay} unit="L/m²" digits={2} />
              <Comparison label="Total air 14 hari" before={kpi.before.totalLiters} after={kpi.after.totalLiters} unit="L" />
              <Comparison label="Waktu kerja siram manual" before={kpi.before.manualMinutes / 60} after={kpi.after.manualMinutes / 60} unit="jam" digits={1} />
              <Comparison label="Hari hujan" before={kpi.before.rainDays} after={kpi.after.rainDays} unit="hari" showChange={false} />
            </div>
          ) : (
            <EmptyState icon={TbChartBar} title="Belum bisa dibandingkan">
              Perbandingan muncul setelah ada log untuk kedua periode.
            </EmptyState>
          )}
        </Panel>

        <Panel className="lg:col-span-12" aria-labelledby="use-title">
          <PanelTitle
            id="use-title"
            icon={TbDroplets}
            title="Pemakaian air harian"
            hint="Liter per m² bedeng. Garis putus-putus: rata-rata tiap periode."
            action={demo || undefined}
          />
          <div className="mt-3">
            <ChartLegend items={[{ color: PHASE_COLOR.AWAL, label: PHASE_LABEL.AWAL }, { color: PHASE_COLOR.PASCA, label: PHASE_LABEL.PASCA }, { color: "#16201a", label: "Rata-rata periode", dashed: true }]} />
          </div>
          {series.length ? (
            <div className="mt-2">
              <WaterUseChart data={series} avgBefore={kpi.before.litersPerM2PerDay} avgAfter={kpi.after.litersPerM2PerDay} installedOn={installedOn} />
            </div>
          ) : (
            <EmptyState icon={TbDroplets} title="Belum ada data pemakaian air" />
          )}
        </Panel>

        <Panel className="lg:col-span-6" aria-labelledby="soil-title">
          <PanelTitle id="soil-title" icon={TbPlant2} title="Kelembapan tanah rata-rata" hint="Semua bedeng, per hari. Lebih stabil berarti penyiraman lebih merata." />
          {series.length ? <div className="mt-3"><SoilTrendChart data={series} installedOn={installedOn} /></div> : <EmptyState icon={TbPlant2} title="Belum ada data" />}
        </Panel>

        <Panel className="lg:col-span-6" aria-labelledby="cyc-title">
          <PanelTitle id="cyc-title" icon={TbClockHour4} title="Siklus siram tercapai" hint="Persentase per hari, 14 hari pascainstalasi." />
          {kpi.after.days ? <div className="mt-3"><CycleChart data={series} /></div> : <EmptyState icon={TbClockHour4} title="Belum ada data pascainstalasi" />}
        </Panel>

        <Panel className="lg:col-span-12" aria-labelledby="log-title">
          <PanelTitle
            id="log-title"
            icon={TbTable}
            title="Log air harian"
            hint="Lampiran laporan PPK Ormawa. Export CSV bisa dibuka di Excel atau Google Sheets."
            action={demo || undefined}
          />
          <div className="mt-4">
            <WaterLogTable logs={data.logs} beds={beds} siteId={siteId} />
          </div>
        </Panel>

        <Panel className="scroll-mt-4 lg:col-span-12" id="perawatan-saringan" aria-labelledby="filter-title">
          <PanelTitle
            id="filter-title"
            icon={TbFilter}
            title="Perawatan saringan & tandon"
            hint="Riwayat pembersihan saringan air sungai. Kekeruhan sebelum dan sesudah menunjukkan saringan masih bekerja."
          />
          <div className="mt-2">
            <FilterLogSection logs={data.filterLogs} onSaved={reload} />
          </div>
        </Panel>
      </div>
    </>
  );
}
