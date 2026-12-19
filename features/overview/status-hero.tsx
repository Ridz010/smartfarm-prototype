"use client";

import Link from "next/link";
import { TbAlertOctagon, TbAlertTriangle, TbCircleCheck, TbClockHour4, TbLock } from "react-icons/tb";
import { Freshness } from "@/components/common/freshness";
import { Button } from "@/components/ui/button";
import { ALERT_COPY } from "@/lib/domain/alert-catalog";
import { tankLevel, type Level } from "@/lib/domain/status";
import { cn } from "@/lib/utils";
import { pumpView } from "../control/pump-state";
import { useLive } from "../live/live-provider";

const TONE: Record<Level, { box: string; icon: string }> = {
  aman: { box: "bg-ok-soft border-ok/20", icon: "text-ok" },
  cek: { box: "bg-warn-soft border-warn-mark/40", icon: "text-warn" },
  bahaya: { box: "bg-danger-soft border-danger/30", icon: "text-danger" },
  idle: { box: "bg-secondary border-border", icon: "text-muted-foreground" },
};

/**
 * The one thing on the home screen everyone reads first: is the garden fine,
 * and if not, what do I do now. It answers in a sentence and one next step, so a
 * kader who never opens another menu still knows what to do.
 * Priority order mirrors real risk: pump lock, critical alert, device lost, other alerts.
 */
export function StatusHero() {
  const { snapshot, clockOffsetMs } = useLive();
  if (!snapshot) return null;
  const site = snapshot.site.id;
  const pump = pumpView(snapshot);
  const alerts = [...snapshot.openAlerts].sort((a, b) =>
    a.severity === b.severity ? b.openedAt.localeCompare(a.openedAt) : a.severity === "KRITIS" ? -1 : 1,
  );
  const top = alerts[0];
  const device = snapshot.device.status;
  const tank = tankLevel(snapshot.telemetry?.sensors.waterLevelPct, snapshot.config.tankMinSafePct);

  let level: Level;
  let title: string;
  let body: string;
  let Icon = TbCircleCheck;

  if (!snapshot.telemetry) {
    level = "idle";
    Icon = TbClockHour4;
    title = "Menunggu data dari alat";
    body = "Pastikan kotak panel di kebun menyala. Data biasanya masuk dalam beberapa detik.";
  } else if (pump.state === "LOCKED") {
    level = "bahaya";
    Icon = TbLock;
    title = "Pompa dikunci untuk keamanan";
    body = pump.lockMessage ?? "";
  } else if (top?.severity === "KRITIS") {
    level = "bahaya";
    Icon = TbAlertOctagon;
    title = top.title;
    body = ALERT_COPY[top.type].steps[0];
  } else if (device === "OFFLINE") {
    level = "cek";
    Icon = TbAlertTriangle;
    title = "Alat di kebun tidak terhubung";
    body = "Penyiraman tetap berjalan memakai jadwal terakhir. Cek listrik dan sinyal di kotak panel.";
  } else if (top) {
    level = "cek";
    Icon = TbAlertTriangle;
    title = top.title;
    body = ALERT_COPY[top.type].steps[0];
  } else if (tank === "cek") {
    // Not an alert yet, but the one thing a kader can prevent today: the pump lock.
    level = "cek";
    Icon = TbAlertTriangle;
    title = "Air tandon mulai sedikit";
    body = `Masih aman, tetapi isi tandon hari ini. Jika turun ke ${snapshot.config.tankMinSafePct}%, pompa berhenti sendiri.`;
  } else {
    level = "aman";
    title = "Kebun dalam kondisi baik";
    body = "Tanah, air tandon, dan listrik normal. Tidak ada yang perlu dikerjakan sekarang.";
  }

  const tone = TONE[level];

  return (
    <section
      aria-labelledby="hero-title"
      aria-live="polite"
      className={cn("rounded-xl border p-5 sm:p-6", tone.box)}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-start gap-4">
          <Icon aria-hidden className={cn("mt-0.5 size-9 shrink-0 sm:size-10", tone.icon)} />
          <div className="min-w-0">
            <h2 id="hero-title" className="text-2xl leading-tight font-medium text-foreground sm:text-[28px]">
              {title}
            </h2>
            <p className="mt-1.5 max-w-2xl text-base text-foreground/85">{body}</p>
            <p className="mt-2 text-sm text-muted-foreground">
              <Freshness iso={snapshot.device.lastSeenAt} clockOffsetMs={clockOffsetMs} />
            </p>
          </div>
        </div>
        {alerts.length > 0 && (
          <Button asChild size="lg" variant={level === "bahaya" ? "default" : "outline"} className="shrink-0 sm:self-center">
            <Link href={`/${site}/peringatan`}>
              {alerts.length === 1 ? "Lihat cara menangani" : `Lihat ${alerts.length} peringatan`}
            </Link>
          </Button>
        )}
      </div>
    </section>
  );
}
