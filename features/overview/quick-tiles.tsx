"use client";

import Link from "next/link";
import { AnimatedNumber } from "@/components/common/animated-number";
import { Panel } from "@/components/common/panel";
import { LEVEL_FILL, StatusBadge } from "@/components/common/status";
import { Button } from "@/components/ui/button";
import { tankLiters } from "@/lib/domain/metrics";
import { interlockFromTelemetry } from "@/lib/domain/safety";
import { soilLevel, tankLevel } from "@/lib/domain/status";
import { fmt } from "@/lib/format";
import { cn } from "@/lib/utils";
import { pumpView } from "../control/pump-state";
import { useLive } from "../live/live-provider";

/*
 * Three plain questions a kader asks on arrival, one card each:
 * "Is there water?", "Is the pump running?", "Is the soil wet enough?".
 * Each answers with one big word or number, one sentence, and at most one action.
 */

function TileLabel({ children, id }: { children: React.ReactNode; id: string }) {
  return (
    <h2 id={id} className="text-base font-medium text-muted-foreground">
      {children}
    </h2>
  );
}

export function TankTile() {
  const { snapshot } = useLive();
  if (!snapshot) return null;
  const pct = snapshot.telemetry?.sensors.waterLevelPct ?? null;
  const minSafe = snapshot.config.tankMinSafePct;
  // While the tank lock holds (it re-arms 5 points above the limit), the tank reads as
  // "Hampir habis" too, so the tile never says "Mulai sedikit" next to a locked pump.
  const t = snapshot.telemetry;
  const tankLocked = t ? interlockFromTelemetry(t, snapshot.config).reason === "TANK_LOW" : false;
  const level = tankLocked ? "bahaya" : tankLevel(pct, minSafe);
  const cap = snapshot.site.tankCapacityL;
  const fill = level === "aman" ? "var(--water-fill)" : LEVEL_FILL[level];
  const word = level === "bahaya" ? "Hampir habis" : level === "cek" ? "Mulai sedikit" : level === "aman" ? "Cukup" : "Tidak ada data";

  return (
    <Panel aria-labelledby="tile-tank" className="flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <TileLabel id="tile-tank">Air tandon</TileLabel>
        <StatusBadge size="sm" level={level} label={word} />
      </div>
      <p className="mt-3 flex items-baseline gap-1">
        <AnimatedNumber value={pct} className="text-5xl leading-none font-medium" />
        <span className="text-2xl text-muted-foreground">%</span>
      </p>
      <p className="num mt-1.5 text-[15px] text-muted-foreground">
        Sekitar {pct === null ? "–" : fmt(tankLiters(pct, cap))} dari {fmt(cap)} liter
      </p>
      {/* Plain fill bar with the safety limit marked, read like a phone battery. */}
      <div className="relative mt-4 h-3 rounded-full bg-muted" aria-hidden>
        <div
          className="h-full rounded-full transition-[width] duration-700 ease-out"
          style={{ width: `${Math.max(0, Math.min(100, pct ?? 0))}%`, background: fill }}
        />
        <div className="absolute -top-1 -bottom-1 w-0.5 rounded bg-danger" style={{ left: `${minSafe}%` }} />
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        Garis merah = batas aman {minSafe}%. Di bawahnya pompa berhenti sendiri.
      </p>
    </Panel>
  );
}

export function PumpTile() {
  const { snapshot } = useLive();
  if (!snapshot) return null;
  const pump = pumpView(snapshot);
  const t = snapshot.telemetry;
  const auto = t?.actuator.mode !== "MANUAL";
  const big = pump.state === "ON" ? "Menyala" : pump.state === "LOCKED" ? "Terkunci" : pump.state === "OFF" ? "Mati" : "–";

  return (
    <Panel aria-labelledby="tile-pump" className={cn("flex flex-col", pump.locked && t && "border-danger/40")}>
      <div className="flex items-center justify-between gap-2">
        <TileLabel id="tile-pump">Pompa air</TileLabel>
        <span className="rounded-full bg-secondary px-2.5 py-0.5 text-sm font-medium">
          {auto ? "Otomatis" : "Manual"}
        </span>
      </div>
      <p className={cn("mt-3 text-5xl leading-none font-medium", pump.state === "LOCKED" && "text-danger")}>{big}</p>
      <p className="num mt-1.5 text-[15px] text-muted-foreground">
        {pump.state === "ON" && t
          ? `Mengalirkan ${fmt(t.sensors.flowRateLpm, 1)} liter per menit`
          : pump.state === "LOCKED"
            ? "Tidak bisa dinyalakan sampai kondisi aman"
            : auto
              ? "Menyala sendiri saat tanah kering atau sesuai jadwal"
              : "Hanya menyala jika dinyalakan dari layar Siram"}
      </p>
      <div className="mt-auto pt-4">
        <Button asChild variant="outline" className="w-full">
          <Link href={`/${snapshot.site.id}/kontrol`}>
            {auto ? "Atur pompa dan jadwal" : "Nyalakan atau matikan pompa"}
          </Link>
        </Button>
      </div>
    </Panel>
  );
}

export function SoilTile() {
  const { snapshot } = useLive();
  if (!snapshot) return null;
  const t = snapshot.telemetry;
  const reads = snapshot.beds.map((b) => {
    const m = t?.sensors.soil.find((s) => s.bedId === b.id)?.moisturePct ?? null;
    const band = snapshot.config.groups[b.group];
    return { bed: b, level: soilLevel(m, band), dry: m !== null && m < band.minPct };
  });
  const known = reads.filter((r) => r.level !== "idle");
  const ok = known.filter((r) => r.level === "aman").length;
  const off = known.filter((r) => r.level !== "aman");
  const level = !known.length ? "idle" : off.some((r) => r.level === "bahaya") ? "bahaya" : off.length ? "cek" : "aman";

  return (
    <Panel aria-labelledby="tile-soil" className="flex flex-col">
      <div className="flex items-center justify-between gap-2">
        <TileLabel id="tile-soil">Tanah bedeng</TileLabel>
        <StatusBadge size="sm" level={level} label={level === "aman" ? "Lembap pas" : undefined} />
      </div>
      <p className="mt-3 flex items-baseline gap-2">
        <span className="num text-5xl leading-none font-medium">{ok}</span>
        <span className="text-2xl text-muted-foreground">dari {reads.length}</span>
      </p>
      <p className="mt-1.5 text-[15px] text-muted-foreground">
        {off.length === 0
          ? "Semua bedeng lembapnya pas."
          : `bedeng lembapnya pas. Perlu dicek: ${off
              .map((r) => `${r.bed.id} (${r.dry ? "kering" : "terlalu basah"})`)
              .join(", ")}.`}
      </p>
      <div className="mt-auto pt-4">
        <Button asChild variant="outline" className="w-full">
          <a href="#peta">
            Lihat peta bedeng
          </a>
        </Button>
      </div>
    </Panel>
  );
}
