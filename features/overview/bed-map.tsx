"use client";

import Link from "next/link";
import { useState } from "react";
import { TbDroplet } from "react-icons/tb";
import { MoistureBand } from "@/components/common/moisture-band";
import { Panel, PanelTitle } from "@/components/common/panel";
import { StatusBadge } from "@/components/common/status";
import { GROUP_LABEL, TANK_LAYOUT } from "@/lib/domain/sites";
import { soilLevel, soilWord, tankLevel, type Level } from "@/lib/domain/status";
import type { Bed, LiveSnapshot } from "@/lib/domain/types";
import { fmt, fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLive } from "../live/live-provider";

const BED_STYLE: Record<Level, string> = {
  aman: "bg-primary-soft border-primary/35",
  cek: "bg-warn-soft border-warn-mark",
  bahaya: "bg-danger-soft border-danger-mark",
  idle: "bg-muted border-border",
};

interface BedRead {
  bed: Bed;
  moisture: number | null;
  level: Level;
  watering: boolean;
}

function readBeds(snapshot: LiveSnapshot): BedRead[] {
  const t = snapshot.telemetry;
  return snapshot.beds.map((bed) => {
    const moisture = t?.sensors.soil.find((s) => s.bedId === bed.id)?.moisturePct ?? null;
    return {
      bed,
      moisture,
      level: soilLevel(moisture, snapshot.config.groups[bed.group]),
      watering: Boolean(t?.actuator.openValves.includes(bed.id) && t.sensors.flowRateLpm > 0),
    };
  });
}

const rank: Record<Level, number> = { bahaya: 3, cek: 2, idle: 1, aman: 0 };

/**
 * The garden as it lies on the ground, so kader can match a coloured block to
 * the bed in front of them. This replaces the aerial photo of the reference:
 * a 200 m2 plot is too small for satellite imagery to be useful.
 */
export function BedMap() {
  const { snapshot } = useLive();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  if (!snapshot) return null;

  const reads = readBeds(snapshot);
  const worst = [...reads].sort((a, b) => rank[b.level] - rank[a.level])[0];
  const selected = reads.find((r) => r.bed.id === selectedId) ?? worst ?? reads[0];
  const { site } = snapshot;
  const tank = TANK_LAYOUT[site.id];
  const tankPct = snapshot.telemetry?.sensors.waterLevelPct ?? null;
  const tLevel = tankLevel(tankPct, snapshot.config.tankMinSafePct);
  const pct = (v: number, of: number) => `${(v / of) * 100}%`;
  const needAttention = reads.filter((r) => r.level === "cek" || r.level === "bahaya").length;

  return (
    <Panel aria-labelledby="map-title">
      <PanelTitle
        id="map-title"
        title="Peta bedeng"
        hint={
          needAttention
            ? `${needAttention} dari ${reads.length} bedeng perlu dicek. Ketuk bedeng untuk melihat detail.`
            : "Semua bedeng lembapnya pas. Ketuk bedeng untuk melihat detail."
        }
        action={
          <span className="num hidden text-sm text-muted-foreground sm:block">
            Lahan {fmt(site.plotWidthM)} × {fmt(site.plotLengthM)} m
          </span>
        }
      />

      <div className="mt-4 grid gap-4 2xl:grid-cols-[minmax(0,1fr)_264px]">
        {/* Desktop/tablet: to-scale plot */}
        <div
          className="relative hidden w-full rounded-lg border border-border bg-secondary md:block"
          style={{ aspectRatio: `${site.plotWidthM} / ${site.plotLengthM}` }}
        >
          {reads.map((r) => {
            const { x, y, w, h } = r.bed.layout;
            const isSel = r.bed.id === selected?.bed.id;
            return (
              <button
                key={r.bed.id}
                type="button"
                onClick={() => setSelectedId(r.bed.id)}
                aria-pressed={isSel}
                aria-label={`${r.bed.name}, ${r.bed.plants.join(" dan ")}, kelembapan ${r.moisture === null ? "tidak ada data" : `${Math.round(r.moisture)} persen`}, ${soilWord(r.moisture, snapshot.config.groups[r.bed.group])}${r.watering ? ", sedang disiram" : ""}`}
                className={cn(
                  "absolute flex flex-col justify-between overflow-hidden rounded-md border-2 p-2 text-left transition-[filter] hover:brightness-[0.97]",
                  BED_STYLE[r.level],
                  r.watering && "border-water",
                  isSel && "ring-2 ring-foreground ring-offset-2 ring-offset-secondary",
                )}
                style={{ left: pct(x, site.plotWidthM), top: pct(y, site.plotLengthM), width: pct(w, site.plotWidthM), height: pct(h, site.plotLengthM) }}
              >
                <span className="flex items-center justify-between gap-1 text-xs font-semibold text-foreground">
                  <span className="truncate">
                    {r.bed.id} · {r.bed.plants[0]}
                  </span>
                  {r.watering && <TbDroplet aria-hidden className="size-4 shrink-0 text-water" />}
                </span>
                <span className="num text-2xl leading-none font-medium text-foreground">
                  {r.moisture === null ? "–" : `${Math.round(r.moisture)}%`}
                </span>
              </button>
            );
          })}

          {/* Tank + filter block */}
          <div
            className="absolute flex flex-col overflow-hidden rounded-md border-2 border-water/50 bg-card"
            style={{ left: pct(tank.x, site.plotWidthM), top: pct(tank.y, site.plotLengthM), width: pct(tank.w, site.plotWidthM), height: pct(tank.h, site.plotLengthM) }}
            aria-hidden
          >
            <div className="relative flex-1">
              <div
                className={cn("absolute inset-x-0 bottom-0 transition-[height] duration-700", tLevel === "bahaya" ? "bg-danger-mark/70" : "bg-water-fill/70")}
                style={{ height: `${tankPct ?? 0}%` }}
              />
              <span className="num absolute inset-x-0 top-1 text-center text-xs font-semibold">
                {tankPct === null ? "–" : `${Math.round(tankPct)}%`}
              </span>
            </div>
            <span className="bg-card px-1 py-0.5 text-center text-[10px] leading-tight text-muted-foreground">Tandon</span>
          </div>
        </div>

        {/* Mobile: tiles, because a to-scale map is unreadable at 360 px */}
        <ul className="grid grid-cols-2 gap-2 md:hidden">
          {reads.map((r) => {
            const isSel = r.bed.id === selected?.bed.id;
            return (
              <li key={r.bed.id}>
                <button
                  type="button"
                  onClick={() => setSelectedId(r.bed.id)}
                  aria-pressed={isSel}
                  className={cn(
                    "flex min-h-[76px] w-full flex-col justify-between rounded-lg border-2 p-2.5 text-left",
                    BED_STYLE[r.level],
                    r.watering && "border-water",
                    isSel && "ring-2 ring-foreground ring-offset-1",
                  )}
                >
                  <span className="flex items-center justify-between text-xs font-semibold">
                    <span className="truncate">
                      {r.bed.id} · {r.bed.plants[0]}
                    </span>
                    {r.watering && <TbDroplet aria-label="sedang disiram" className="size-4 text-water" />}
                  </span>
                  <span className="num text-2xl leading-none font-medium">
                    {r.moisture === null ? "–" : `${Math.round(r.moisture)}%`}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>

        {selected && <BedDetail read={selected} snapshot={snapshot} />}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground" aria-label="Keterangan warna">
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-2 border-primary/35 bg-primary-soft" />Lembap pas</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-2 border-warn-mark bg-warn-soft" />Perlu cek</li>
        <li className="flex items-center gap-1.5"><span className="size-3 rounded-sm border-2 border-danger-mark bg-danger-soft" />Bahaya</li>
        <li className="flex items-center gap-1.5"><TbDroplet aria-hidden className="size-3.5 text-water" />Sedang disiram</li>
      </ul>
    </Panel>
  );
}

function BedDetail({ read, snapshot }: { read: BedRead; snapshot: LiveSnapshot }) {
  const band = snapshot.config.groups[read.bed.group];
  return (
    <div className="rounded-lg border border-border p-4" aria-live="polite">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-lg leading-tight">
            {read.bed.name}: {read.bed.plants.join(", ")}
          </h3>
          <p className="text-sm text-muted-foreground">
            {GROUP_LABEL[read.bed.group]} · {fmt(read.bed.areaM2)} m²
          </p>
        </div>
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <p className="num text-[34px] leading-none font-medium">
          {read.moisture === null ? "–" : `${fmt(read.moisture, 0)}%`}
        </p>
        <StatusBadge size="sm" level={read.level} label={soilWord(read.moisture, band)} />
      </div>
      <MoistureBand className="mt-3" value={read.moisture} band={band} showScale label={`Kelembapan tanah ${read.bed.name}`} />
      <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-muted-foreground">Keran bedeng</dt>
          <dd className="font-medium">{read.watering ? "Terbuka, sedang disiram" : "Tertutup"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Mulai tanam</dt>
          <dd className="font-medium">{fmtDate(read.bed.plantedOn, { day: "numeric", month: "short", year: "numeric" })}</dd>
        </div>
      </dl>
      <Link
        href={`/${snapshot.site.id}/bedeng#${read.bed.id}`}
        className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Buka catatan perawatan dan panen
      </Link>
    </div>
  );
}
