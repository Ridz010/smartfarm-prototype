"use client";

import { TbLock, TbPlayerPlay, TbPlayerStop, TbClockHour4 } from "react-icons/tb";
import { Panel } from "@/components/common/panel";
import { StatusBadge } from "@/components/common/status";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import { useLive } from "../live/live-provider";
import { pumpView } from "./pump-state";
import { useCommand } from "./use-command";

function PendingNote() {
  const { snapshot } = useLive();
  const p = snapshot?.pendingCommand;
  if (!p) return null;
  return (
    <p role="status" className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
      <TbClockHour4 aria-hidden className="size-4" />
      {p.delivery === "QUEUED"
        ? "Perintah antre, akan dijalankan saat alat tersambung."
        : "Menunggu konfirmasi dari alat…"}
    </p>
  );
}

const OBSERVER_NOTE = "Peran pengamat hanya bisa melihat.";

/** Auto/Manual toggle. Auto is the default because it applies the thresholds even when nobody is watching. */
export function ModeCard({ className }: { className?: string }) {
  const { snapshot, role } = useLive();
  const { run, busy } = useCommand();
  if (!snapshot) return null;
  const reported = snapshot.telemetry?.actuator.mode ?? snapshot.pendingCommand?.mode ?? "AUTO";
  const auto = reported === "AUTO";
  const readOnly = role === "PENGAMAT";

  return (
    <Panel className={cn("flex flex-col", className)}>
      <h2 className="text-lg leading-snug">Siram otomatis</h2>
      <p className="mt-1 text-[15px] text-muted-foreground">
        {auto ? "Pompa menyala sendiri sesuai kelembapan tanah dan jadwal." : "Pompa hanya menyala jika dinyalakan dari dasbor."}
      </p>
      <div className="mt-auto flex items-center gap-3 pt-4">
        <Switch
          id="mode-switch"
          checked={auto}
          disabled={busy || readOnly || !snapshot.telemetry}
          onCheckedChange={(on) =>
            run({ mode: on ? "AUTO" : "MANUAL", pumpState: "OFF" }, on ? "Mode otomatis diaktifkan" : "Mode manual diaktifkan")
          }
          aria-describedby={readOnly ? "mode-ro" : undefined}
        />
        <label htmlFor="mode-switch" className="font-medium">
          {auto ? "Nyala (otomatis)" : "Mati (manual)"}
        </label>
      </div>
      {readOnly && (
        <p id="mode-ro" className="mt-1 text-xs text-muted-foreground">
          {OBSERVER_NOTE}
        </p>
      )}
      <PendingNote />
    </Panel>
  );
}

/**
 * Manual pump switch. The disabled state is driven by the same interlock
 * function the backend and ESP32 use; the reason is spelled out next to the
 * button, because a greyed-out button with no explanation gets "fixed" by hand
 * at the panel box.
 */
export function PumpCard({ className, large = false }: { className?: string; large?: boolean }) {
  const { snapshot, role } = useLive();
  const { run, busy } = useCommand();
  if (!snapshot) return null;
  const pump = pumpView(snapshot);
  const t = snapshot.telemetry;
  const manual = t?.actuator.mode === "MANUAL";
  const on = pump.state === "ON";
  const readOnly = role === "PENGAMAT";
  const noteId = "pump-note";

  let note: string | null = null;
  if (pump.locked) note = pump.lockMessage;
  else if (!manual) note = "Matikan siram otomatis dulu jika ingin menyalakan pompa sendiri.";
  else if (readOnly) note = OBSERVER_NOTE;

  const startDisabled = busy || pump.locked || !manual || readOnly;

  return (
    <Panel className={cn("flex flex-col", pump.locked && "border-danger/40", className)}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-lg leading-snug">Pompa air</h2>
        <StatusBadge size="sm" level={pump.level} label={pump.label} />
      </div>

      {t && (
        <p className="num mt-1 text-[15px] text-muted-foreground">
          {on
            ? `${t.actuator.openValves.length} keran bedeng terbuka, ${t.sensors.flowRateLpm.toFixed(1).replace(".", ",")} liter per menit`
            : "Tidak ada aliran"}
        </p>
      )}

      <div className={cn("mt-auto flex flex-wrap gap-2 pt-4", large && "pt-6")}>
        {on && manual ? (
          <Button
            variant="outline"
            size={large ? "lg" : "default"}
            disabled={busy || readOnly}
            onClick={() => run({ mode: "MANUAL", pumpState: "OFF" }, "Perintah matikan pompa terkirim")}
            className="flex-1"
          >
            <TbPlayerStop aria-hidden /> Matikan pompa
          </Button>
        ) : (
          <Button
            size={large ? "lg" : "default"}
            disabled={startDisabled}
            aria-describedby={note ? noteId : undefined}
            onClick={() => run({ mode: "MANUAL", pumpState: "ON" }, "Perintah nyalakan pompa terkirim")}
            className="flex-1"
          >
            {pump.locked ? <TbLock aria-hidden /> : <TbPlayerPlay aria-hidden />}
            Nyalakan pompa
          </Button>
        )}
      </div>
      {note && (
        <p id={noteId} className={cn("mt-2 text-sm", pump.locked ? "font-medium text-danger" : "text-muted-foreground")}>
          {note}
        </p>
      )}
    </Panel>
  );
}
