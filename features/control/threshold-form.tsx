"use client";

import { useMemo, useState } from "react";
import { TbAdjustmentsHorizontal, TbCalendarTime, TbDeviceFloppy, TbPlus, TbRestore, TbTrash } from "react-icons/tb";
import { MoistureBand } from "@/components/common/moisture-band";
import { Panel, PanelTitle } from "@/components/common/panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { GROUP_HINT, GROUP_LABEL, MAX_SCHEDULE_SLOTS } from "@/lib/domain/sites";
import type { ControlConfig, PlantGroup } from "@/lib/domain/types";
import { fmt } from "@/lib/format";
import { useLive } from "../live/live-provider";
import { useCommand } from "./use-command";

const GROUP_ORDER: PlantGroup[] = ["rimpang", "herbal", "bunga", "sukulen"];

export function ThresholdForm() {
  const { snapshot, role } = useLive();
  const { run, busy } = useCommand();
  const serverConfig = snapshot?.config ?? null;
  // null = no local edits: the form follows the live config, so a change made by
  // another operator shows up here instead of being overwritten on the next save.
  const [edits, setDraft] = useState<ControlConfig | null>(null);
  const draft = edits ?? serverConfig;
  const dirty = useMemo(() => edits !== null && JSON.stringify(edits) !== JSON.stringify(serverConfig), [edits, serverConfig]);

  if (!snapshot || !draft || !serverConfig) return null;
  const canEdit = role === "TEKNIS";
  const t = snapshot.telemetry;
  const groupsInUse = GROUP_ORDER.filter((g) => snapshot.beds.some((b) => b.group === g));

  const setGroup = (g: PlantGroup, [minPct, maxPct]: number[]) =>
    setDraft({ ...draft, groups: { ...draft.groups, [g]: { minPct, maxPct } } });

  const setSlot = (id: string, patch: Partial<ControlConfig["schedule"][number]>) =>
    setDraft({ ...draft, schedule: draft.schedule.map((s) => (s.id === id ? { ...s, ...patch } : s)) });

  const scheduleError = draft.schedule.some((s) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(s.time) || s.durationMin < 1 || s.durationMin > 60)
    ? "Isi jam dengan format JJ:MM dan durasi 1 sampai 60 menit."
    : null;

  const save = async () => {
    const ok = await run(
      {
        mode: t?.actuator.mode ?? "AUTO",
        pumpState: t?.actuator.mode === "MANUAL" ? t.actuator.pumpState : "OFF",
        config: { ...draft, schedule: [...draft.schedule].sort((a, b) => a.time.localeCompare(b.time)) },
      },
      "Pengaturan baru dikirim ke alat",
    );
    if (ok) setDraft(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {!canEdit && (
        <p className="rounded-xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          Ambang batas dan jadwal hanya bisa diubah oleh <strong className="text-foreground">Tim Teknis</strong>. Ganti peran
          di kanan atas untuk mencoba (simulasi peran, belum ada login).
        </p>
      )}

      <Panel aria-labelledby="tank-limit-title">
        <PanelTitle
          id="tank-limit-title"
          icon={TbAdjustmentsHorizontal}
          title="Batas aman tandon"
          hint="Pompa dikunci jika air tandon sama atau di bawah batas ini, supaya pompa tidak menyedot udara dan rusak."
        />
        <div className="mt-5 flex items-center gap-4">
          <Slider
            aria-label="Batas aman tandon dalam persen"
            min={10}
            max={60}
            step={1}
            value={[draft.tankMinSafePct]}
            onValueChange={([v]) => setDraft({ ...draft, tankMinSafePct: v })}
            disabled={!canEdit}
            className="flex-1"
          />
          <span className="num w-14 text-right font-medium text-2xl">{draft.tankMinSafePct}%</span>
        </div>
        <p className="num mt-2 text-sm text-muted-foreground">
          ≈ {fmt((draft.tankMinSafePct / 100) * snapshot.site.tankCapacityL)} L disisakan di tandon {fmt(snapshot.site.tankCapacityL)} L.
          Kunci dibuka lagi setelah air naik 5% di atas batas.
        </p>
      </Panel>

      <Panel aria-labelledby="groups-title">
        <PanelTitle
          id="groups-title"
          icon={TbAdjustmentsHorizontal}
          title="Ambang kelembapan tanah"
          hint="Saat siram otomatis menyala, bedeng disiram jika tanah lebih kering dari angka kiri, dan berhenti sebelum melewati angka kanan."
        />
        <div className="mt-4 flex flex-col divide-y divide-border">
          {groupsInUse.map((g) => {
            const band = draft.groups[g];
            const beds = snapshot.beds.filter((b) => b.group === g);
            return (
              <fieldset key={g} className="grid gap-4 py-4 first:pt-0 last:pb-0 md:grid-cols-[1fr_1.1fr]">
                <div>
                  <legend className="font-medium">{GROUP_LABEL[g]}</legend>
                  <p className="text-sm text-muted-foreground">{GROUP_HINT[g]}</p>
                  <div className="mt-3 flex items-center gap-3">
                    <Slider
                      aria-label={`Rentang kelembapan ${GROUP_LABEL[g]}`}
                      thumbLabels={[`Batas bawah ${GROUP_LABEL[g]}`, `Batas atas ${GROUP_LABEL[g]}`]}
                      min={5}
                      max={95}
                      step={1}
                      minStepsBetweenThumbs={10}
                      value={[band.minPct, band.maxPct]}
                      onValueChange={(v) => setGroup(g, v)}
                      disabled={!canEdit}
                      className="flex-1"
                    />
                    <span className="num w-[84px] text-right text-sm font-semibold">
                      {band.minPct}–{band.maxPct}%
                    </span>
                  </div>
                </div>
                <ul className="flex flex-col gap-2.5" aria-label={`Bedeng kelompok ${GROUP_LABEL[g]}`}>
                  {beds.map((b) => {
                    const v = t?.sensors.soil.find((s) => s.bedId === b.id)?.moisturePct ?? null;
                    return (
                      <li key={b.id} className="grid grid-cols-[110px_1fr_44px] items-center gap-2 text-sm">
                        <span className="truncate">
                          {b.id} · {b.plants[0]}
                        </span>
                        <MoistureBand value={v} band={band} label={`Kelembapan ${b.name}`} />
                        <span className="num text-right font-medium">{v === null ? "–" : `${Math.round(v)}%`}</span>
                      </li>
                    );
                  })}
                </ul>
              </fieldset>
            );
          })}
        </div>
      </Panel>

      <Panel aria-labelledby="schedule-title">
        <PanelTitle
          id="schedule-title"
          icon={TbCalendarTime}
          title="Jadwal siram harian"
          hint={`Maksimal ${MAX_SCHEDULE_SLOTS} jadwal (WITA). Bedeng yang sudah cukup basah dilewati otomatis.`}
        />
        {draft.schedule.length === 0 ? (
          <p className="mt-4 rounded-lg bg-secondary px-4 py-3 text-sm text-muted-foreground">
            Belum ada jadwal. Penyiraman hanya mengikuti ambang kelembapan tanah.
          </p>
        ) : (
          <ul className="mt-4 flex flex-col gap-2">
            {draft.schedule.map((s, i) => (
              <li key={s.id} className="flex flex-wrap items-end gap-3 rounded-lg bg-secondary p-3">
                <div className="grid gap-1">
                  <Label htmlFor={`time-${s.id}`}>Jam ke-{i + 1}</Label>
                  <Input
                    id={`time-${s.id}`}
                    type="time"
                    value={s.time}
                    onChange={(e) => setSlot(s.id, { time: e.target.value })}
                    disabled={!canEdit}
                    className="num h-11 w-[130px] bg-card md:h-10"
                  />
                </div>
                <div className="grid gap-1">
                  <Label htmlFor={`dur-${s.id}`}>Durasi (menit)</Label>
                  <Input
                    id={`dur-${s.id}`}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={60}
                    value={s.durationMin}
                    onChange={(e) => setSlot(s.id, { durationMin: Number(e.target.value) })}
                    disabled={!canEdit}
                    className="num h-11 w-[110px] bg-card md:h-10"
                  />
                </div>
                <div className="flex h-11 items-center gap-2 md:h-10">
                  <Switch
                    id={`en-${s.id}`}
                    checked={s.enabled}
                    onCheckedChange={(on) => setSlot(s.id, { enabled: on })}
                    disabled={!canEdit}
                  />
                  <Label htmlFor={`en-${s.id}`}>{s.enabled ? "Aktif" : "Nonaktif"}</Label>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  className="ml-auto text-muted-foreground hover:text-danger"
                  aria-label={`Hapus jadwal jam ${s.time}`}
                  disabled={!canEdit}
                  onClick={() => setDraft({ ...draft, schedule: draft.schedule.filter((x) => x.id !== s.id) })}
                >
                  <TbTrash aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <Button
          variant="outline"
          className="mt-3"
          disabled={!canEdit || draft.schedule.length >= MAX_SCHEDULE_SLOTS}
          onClick={() =>
            setDraft({
              ...draft,
              schedule: [...draft.schedule, { id: `s${Date.now().toString(36)}`, time: "12:00", durationMin: 10, enabled: true }],
            })
          }
        >
          <TbPlus aria-hidden />
          {draft.schedule.length >= MAX_SCHEDULE_SLOTS ? "Jadwal sudah 4 slot" : "Tambah jadwal"}
        </Button>
        {scheduleError && <p className="mt-2 text-sm text-danger">{scheduleError}</p>}
      </Panel>

      {canEdit && (
        <div className="sticky bottom-[72px] z-20 flex flex-wrap items-center justify-end gap-2 rounded-xl border border-border bg-card p-3 shadow-sm md:bottom-3">
          <p className="mr-auto text-sm text-muted-foreground">
            {dirty ? "Ada perubahan yang belum dikirim ke alat." : "Pengaturan sama dengan yang tersimpan di alat."}
          </p>
          <Button variant="ghost" disabled={!dirty || busy} onClick={() => setDraft(null)}>
            <TbRestore aria-hidden /> Batalkan
          </Button>
          <Button disabled={!dirty || busy || Boolean(scheduleError)} onClick={save}>
            <TbDeviceFloppy aria-hidden /> Simpan & kirim ke alat
          </Button>
        </div>
      )}
    </div>
  );
}
