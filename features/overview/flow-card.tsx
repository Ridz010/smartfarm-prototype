"use client";

import { useState } from "react";
import { AnimatedNumber } from "@/components/common/animated-number";
import { Panel } from "@/components/common/panel";
import { fmt, witaHour } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useLive } from "../live/live-provider";

/**
 * Today's water use as 24 hourly bars. Bars (not a line) because each hour is a
 * separate amount of water; kader can spot a watering slot that did not run.
 */
export function FlowCard() {
  const { snapshot } = useLive();
  const [hover, setHover] = useState<number | null>(null);
  if (!snapshot) return null;
  const t = snapshot.telemetry;
  const hours = snapshot.hourlyLiters;
  const nowHour = witaHour(new Date(snapshot.serverTime));
  const max = Math.max(10, ...hours);
  const bedArea = snapshot.beds.reduce((s, b) => s + b.areaM2, 0);
  const todayL = t?.sensors.flowTodayL ?? hours.reduce((a, b) => a + b, 0);
  const focus = hover ?? nowHour;

  return (
    <Panel aria-labelledby="flow-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="flow-title" className="text-lg leading-snug">
            Air terpakai hari ini
          </h2>
          <p className="text-[15px] text-muted-foreground">Per jam, waktu WITA</p>
        </div>
        <dl className="flex gap-5 text-right">
          <div>
            <dt className="text-sm text-muted-foreground">Aliran sekarang</dt>
            <dd className="text-2xl leading-tight font-medium">
              <AnimatedNumber value={t?.sensors.flowRateLpm ?? null} digits={1} />
              <span className="ml-1 text-sm font-normal text-muted-foreground">liter/menit</span>
            </dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Total hari ini</dt>
            <dd className="text-2xl leading-tight font-medium">
              <AnimatedNumber value={todayL} />
              <span className="ml-1 text-sm font-normal text-muted-foreground">liter</span>
            </dd>
          </div>
        </dl>
      </div>

      <p className="num mt-4 h-5 text-sm" aria-live="polite">
        <span className="text-muted-foreground">Jam {String(focus).padStart(2, "0")}.00</span>{" "}
        <span className="font-medium">{fmt(hours[focus])} liter</span>
        {focus === nowHour && <span className="text-muted-foreground"> (berjalan)</span>}
      </p>
      <div
        aria-hidden
        className="mt-2 flex h-24 items-end gap-[3px]"
        onMouseLeave={() => setHover(null)}
      >
        {hours.map((l, h) => (
          <div
            key={h}
            onMouseEnter={() => setHover(h)}
            className="flex h-full flex-1 items-end"
          >
            <div
              className={cn(
                "w-full rounded-t-[3px] transition-[height] duration-500",
                h > nowHour ? "bg-muted" : h === nowHour ? "bg-water" : "bg-water-fill",
                hover === h && "outline-2 outline-offset-1 outline-foreground/60",
              )}
              style={{ height: h > nowHour ? "4%" : `${Math.max(4, (l / max) * 100)}%` }}
            />
          </div>
        ))}
      </div>
      <div aria-hidden className="num mt-1 flex justify-between text-[11px] text-muted-foreground">
        <span>00</span>
        <span>06</span>
        <span>12</span>
        <span>18</span>
        <span>23</span>
      </div>
      <table className="sr-only">
        <caption>Pemakaian air per jam hari ini</caption>
        <tbody>
          {hours.slice(0, nowHour + 1).map((l, h) => (
            <tr key={h}>
              <th scope="row">Jam {h}</th>
              <td>{fmt(l)} liter</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="num mt-3 text-sm text-muted-foreground">
        Rata-rata {fmt(bedArea > 0 ? todayL / bedArea : 0, 2)} liter untuk tiap m² dari {fmt(bedArea)} m² bedeng.
      </p>
    </Panel>
  );
}
