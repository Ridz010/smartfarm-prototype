"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import type { DailyPoint } from "@/lib/domain/metrics";
import { KPI_TARGET } from "@/lib/domain/metrics";
import type { Phase } from "@/lib/domain/types";
import { fmt, fmtDate } from "@/lib/format";

/**
 * Chart palette, validated with the dataviz checker (light surface, 2 slots):
 * ochre = before (manual bucket watering), field green = after installation.
 * Worst CVD separation dE 9.7, both >= 3:1 on white.
 */
export const PHASE_COLOR: Record<Phase, string> = { AWAL: "#b8742a", PASCA: "#146c43" };
export const PHASE_LABEL: Record<Phase, string> = { AWAL: "14 hari awal", PASCA: "14 hari pascainstalasi" };

const AXIS = { stroke: "#c2c2bb", fontSize: 12, tickLine: false } as const;
const TICK = { fill: "#566059", fontSize: 12 } as const;
const GRID = "#e7e7e1";

function ChartTooltip({ active, payload, unit, digits }: Partial<TooltipContentProps<number, string>> & { unit: string; digits: number }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as DailyPoint & { pct?: number };
  const value = payload[0].value as number;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-sm shadow-md">
      <p className="font-medium">{fmtDate(p.date, { weekday: "short", day: "numeric", month: "short" })}</p>
      <p className="num">
        <span className="mr-1.5 inline-block size-2.5 rounded-sm" style={{ background: PHASE_COLOR[p.phase] }} />
        {fmt(value, digits)} {unit}
      </p>
      <p className="text-xs text-muted-foreground">
        {PHASE_LABEL[p.phase]}
        {p.rained ? " · hujan" : ""}
      </p>
    </div>
  );
}

export function ChartLegend({ items }: { items: { color: string; label: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          {i.dashed ? (
            <span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: i.color }} />
          ) : (
            <span className="size-3 rounded-sm" style={{ background: i.color }} />
          )}
          {i.label}
        </li>
      ))}
    </ul>
  );
}

const tickDate = (d: string) => fmtDate(d, { day: "numeric", month: "numeric" });

/** Daily L/m2 coloured by phase, with each phase's average drawn across its own span. */
export function WaterUseChart({
  data,
  avgBefore,
  avgAfter,
  installedOn,
}: {
  data: DailyPoint[];
  avgBefore: number;
  avgAfter: number;
  installedOn: string;
}) {
  const before = data.filter((d) => d.phase === "AWAL");
  const after = data.filter((d) => d.phase === "PASCA");
  return (
    <ResponsiveContainer width="100%" height={260}>
      <BarChart data={data} margin={{ top: 16, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="date" tickFormatter={tickDate} {...AXIS} tick={TICK} interval="preserveStartEnd" minTickGap={18} />
        <YAxis {...AXIS} tick={TICK} axisLine={false} width={48} tickFormatter={(v: number) => fmt(v, 1)} />
        <Tooltip cursor={{ fill: "rgba(22,32,26,0.06)" }} content={<ChartTooltip unit="L/m²" digits={2} />} />
        <Bar dataKey="litersPerM2" radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {data.map((d) => (
            <Cell key={d.date} fill={PHASE_COLOR[d.phase]} />
          ))}
        </Bar>
        {before.length > 0 && (
          <ReferenceLine
            segment={[{ x: before[0].date, y: avgBefore }, { x: before[before.length - 1].date, y: avgBefore }]}
            stroke="#16201a"
            strokeDasharray="5 4"
            strokeWidth={1.5}
            label={{ value: `rata-rata ${fmt(avgBefore, 2)}`, position: "insideTopLeft", fill: "#16201a", fontSize: 12 }}
          />
        )}
        {after.length > 0 && (
          <ReferenceLine
            segment={[{ x: after[0].date, y: avgAfter }, { x: after[after.length - 1].date, y: avgAfter }]}
            stroke="#16201a"
            strokeDasharray="5 4"
            strokeWidth={1.5}
            label={{ value: `rata-rata ${fmt(avgAfter, 2)}`, position: "insideTopRight", fill: "#16201a", fontSize: 12 }}
          />
        )}
        <ReferenceLine x={installedOn} stroke="#566059" label={{ value: "Instalasi", position: "insideTopRight", fill: "#566059", fontSize: 12 }} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function SoilTrendChart({ data, installedOn }: { data: DailyPoint[]; installedOn: string }) {
  return (
    <ResponsiveContainer width="100%" height={220}>
      <LineChart data={data} margin={{ top: 16, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="date" tickFormatter={tickDate} {...AXIS} tick={TICK} interval="preserveStartEnd" minTickGap={18} />
        <YAxis {...AXIS} tick={TICK} axisLine={false} width={48} domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} />
        <Tooltip content={<ChartTooltip unit="%" digits={0} />} />
        <ReferenceLine x={installedOn} stroke="#566059" label={{ value: "Instalasi", position: "insideTopRight", fill: "#566059", fontSize: 12 }} />
        <Line
          type="monotone"
          dataKey="soilAvgPct"
          stroke="#146c43"
          strokeWidth={2}
          dot={{ r: 3, fill: "#146c43", strokeWidth: 0 }}
          activeDot={{ r: 5, stroke: "#ffffff", strokeWidth: 2 }}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Post-installation cycle achievement per day against the 90% target. */
export function CycleChart({ data }: { data: DailyPoint[] }) {
  const rows = data
    .filter((d) => d.phase === "PASCA" && d.cyclesPlanned > 0)
    .map((d) => ({ ...d, pct: (d.cyclesActual / d.cyclesPlanned) * 100 }));
  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows} margin={{ top: 16, right: 8, left: 0, bottom: 0 }} barCategoryGap={3}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="date" tickFormatter={tickDate} {...AXIS} tick={TICK} interval="preserveStartEnd" minTickGap={18} />
        <YAxis {...AXIS} tick={TICK} axisLine={false} width={48} domain={[0, 100]} tickFormatter={(v: number) => `${v}%`} />
        <Tooltip cursor={{ fill: "rgba(22,32,26,0.06)" }} content={<ChartTooltip unit="% siklus" digits={0} />} />
        <Bar dataKey="pct" radius={[4, 4, 0, 0]} fill="#146c43" isAnimationActive={false} />
        <ReferenceLine
          y={KPI_TARGET.cycleAchievementPct}
          stroke="#16201a"
          strokeDasharray="5 4"
          label={{ value: `target ${KPI_TARGET.cycleAchievementPct}%`, position: "insideBottomLeft", fill: "#16201a", fontSize: 12 }}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
