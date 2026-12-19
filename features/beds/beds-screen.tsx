"use client";

import { useEffect, useMemo, useState } from "react";
import { TbBasket, TbChevronRight, TbNotes, TbPlant2 } from "react-icons/tb";
import { MoistureBand } from "@/components/common/moisture-band";
import { EmptyState, ErrorState, Panel, PanelSkeleton, PanelTitle } from "@/components/common/panel";
import { StatusBadge } from "@/components/common/status";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { GROUP_LABEL } from "@/lib/domain/sites";
import { soilLevel, soilWord } from "@/lib/domain/status";
import type { Bed, BedCareLog, HarvestLog } from "@/lib/domain/types";
import { fmt, fmtDate } from "@/lib/format";
import { useLive } from "../live/live-provider";
import { LiveGate } from "../live/live-gate";
import { useSiteData } from "../live/use-site-data";
import { PageHeader } from "../shell/page-header";
import { CARE_LABEL, PART_LABEL, QUALITY_LABEL } from "./labels";
import { CareForm, HarvestForm } from "./log-forms";

interface GardenResponse {
  care: BedCareLog[];
  harvest: HarvestLog[];
  demoData: boolean;
}

const dateLong = (d: string) => fmtDate(d, { day: "numeric", month: "short", year: "numeric" });

function HarvestSummary({ harvest, beds }: { harvest: HarvestLog[]; beds: Bed[] }) {
  const byPlant = useMemo(() => {
    const m = new Map<string, { kg: number; n: number; part: HarvestLog["part"] }>();
    for (const h of harvest) {
      const cur = m.get(h.plant) ?? { kg: 0, n: 0, part: h.part };
      m.set(h.plant, { kg: cur.kg + h.weightKg, n: cur.n + 1, part: h.part });
    }
    return [...m.entries()].sort((a, b) => b[1].kg - a[1].kg);
  }, [harvest]);
  const total = harvest.reduce((s, h) => s + h.weightKg, 0);

  return (
    <Panel aria-labelledby="harvest-sum">
      <PanelTitle id="harvest-sum" icon={TbBasket} title="Hasil panen tercatat" hint={harvest.length ? `${harvest.length} kali panen dari ${new Set(harvest.map((h) => h.bedId)).size} bedeng` : undefined} />
      {byPlant.length === 0 ? (
        <EmptyState icon={TbBasket} title="Belum ada panen tercatat">
          Catat panen dari halaman detail bedeng, supaya hasil kebun bisa dilaporkan.
        </EmptyState>
      ) : (
        <>
          <p className="num mt-3 font-medium text-[40px] leading-none">
            {fmt(total, 2)} <span className="font-sans text-lg text-muted-foreground">kg total</span>
          </p>
          <ul className="mt-4 flex flex-col gap-2">
            {byPlant.map(([plant, v]) => (
              <li key={plant} className="flex items-baseline justify-between gap-2 rounded-lg bg-secondary px-3 py-2 text-sm">
                <span>
                  <span className="font-medium">{plant}</span>{" "}
                  <span className="text-muted-foreground">({PART_LABEL[v.part].toLowerCase()}, {v.n}×)</span>
                </span>
                <span className="num font-semibold">{fmt(v.kg, 2)} kg</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted-foreground">
            Dari {beds.length} bedeng. Hasil ini untuk pemakaian dan pengolahan anggota kelompok.
          </p>
        </>
      )}
    </Panel>
  );
}

function BedSheet({
  bed,
  care,
  harvest,
  onClose,
  onSaved,
}: {
  bed: Bed | null;
  care: BedCareLog[];
  harvest: HarvestLog[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const { snapshot } = useLive();
  if (!snapshot) return null;
  const band = bed ? snapshot.config.groups[bed.group] : null;
  const moisture = bed ? (snapshot.telemetry?.sensors.soil.find((s) => s.bedId === bed.id)?.moisturePct ?? null) : null;
  const bedCare = bed ? care.filter((c) => c.bedId === bed.id) : [];
  const bedHarvest = bed ? harvest.filter((h) => h.bedId === bed.id) : [];

  return (
    <Sheet open={Boolean(bed)} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-full overflow-y-auto sm:max-w-lg">
        {bed && band && (
          <>
            <SheetHeader>
              <SheetTitle className="font-medium text-2xl font-normal">
                {bed.name}: {bed.plants.join(", ")}
              </SheetTitle>
              <SheetDescription>
                {GROUP_LABEL[bed.group]} · {fmt(bed.areaM2)} m² · ditanam {dateLong(bed.plantedOn)}
              </SheetDescription>
            </SheetHeader>
            <div className="px-4 pb-6">
              <div className="rounded-lg bg-secondary p-4">
                <div className="flex items-end justify-between">
                  <p className="num font-medium text-[34px] leading-none">{moisture === null ? "–" : `${fmt(moisture)}%`}</p>
                  <StatusBadge size="sm" level={soilLevel(moisture, band)} label={soilWord(moisture, band)} />
                </div>
                <MoistureBand className="mt-3" value={moisture} band={band} showScale label={`Kelembapan tanah ${bed.name}`} />
              </div>
              <Tabs defaultValue="care" className="mt-4">
                <TabsList className="w-full">
                  <TabsTrigger value="care" className="min-h-10">Perawatan ({bedCare.length})</TabsTrigger>
                  <TabsTrigger value="harvest" className="min-h-10">Panen ({bedHarvest.length})</TabsTrigger>
                </TabsList>
                <TabsContent value="care" className="mt-3 flex flex-col gap-3">
                  <CareForm bed={bed} onSaved={onSaved} />
                  {bedCare.length === 0 ? (
                    <EmptyState icon={TbNotes} title="Belum ada catatan perawatan" className="py-6" />
                  ) : (
                    <ul className="flex flex-col divide-y divide-border">
                      {bedCare.map((c) => (
                        <li key={c.id} className="py-2.5">
                          <p className="flex justify-between gap-2 text-sm">
                            <span className="font-medium">{CARE_LABEL[c.kind]}</span>
                            <span className="num text-muted-foreground">{dateLong(c.date)}</span>
                          </p>
                          {c.note && <p className="text-sm text-muted-foreground">{c.note}</p>}
                          <p className="text-xs text-muted-foreground">oleh {c.by}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
                <TabsContent value="harvest" className="mt-3 flex flex-col gap-3">
                  <HarvestForm bed={bed} onSaved={onSaved} />
                  {bedHarvest.length === 0 ? (
                    <EmptyState icon={TbBasket} title="Belum ada panen dari bedeng ini" className="py-6" />
                  ) : (
                    <ul className="flex flex-col divide-y divide-border">
                      {bedHarvest.map((h) => (
                        <li key={h.id} className="py-2.5">
                          <p className="flex justify-between gap-2 text-sm">
                            <span className="font-medium">
                              {h.plant}, {PART_LABEL[h.part].toLowerCase()}
                            </span>
                            <span className="num font-semibold">{fmt(h.weightKg, 2)} kg</span>
                          </p>
                          <p className="text-sm text-muted-foreground">
                            {dateLong(h.date)} · kualitas {QUALITY_LABEL[h.quality].toLowerCase()}
                            {h.note ? ` · ${h.note}` : ""}
                          </p>
                          <p className="text-xs text-muted-foreground">oleh {h.by}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </TabsContent>
              </Tabs>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function BedsContent() {
  const { snapshot } = useLive();
  const { data, error, loading, reload } = useSiteData<GardenResponse>("/garden");
  const [openId, setOpenId] = useState<string | null>(null);

  // Deep link from the overview map: /rt03/bedeng#B3 opens that bed.
  useEffect(() => {
    const fromHash = () => {
      const id = window.location.hash.slice(1);
      if (id) setOpenId(id);
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  if (!snapshot) return null;
  const beds = snapshot.beds;
  const care = data?.care ?? [];
  const harvest = data?.harvest ?? [];
  const lastOf = <T extends { bedId: string; date: string }>(rows: T[], bedId: string) => rows.find((r) => r.bedId === bedId);
  const close = () => {
    setOpenId(null);
    if (window.location.hash) history.replaceState(null, "", window.location.pathname);
  };

  return (
    <div className="grid items-start gap-3 lg:grid-cols-12">
      <Panel className="lg:col-span-8" aria-labelledby="beds-title">
        <PanelTitle
          id="beds-title"
          icon={TbPlant2}
          title="Daftar bedeng"
          hint={`${beds.length} bedeng · ${fmt(beds.reduce((s, b) => s + b.areaM2, 0))} m² ditanami dari ${fmt(snapshot.site.areaM2)} m² lahan`}
          action={data?.demoData ? <span className="rounded-md bg-warn-soft px-2 py-1 text-xs font-medium text-warn">Data contoh</span> : undefined}
        />
        {error && <ErrorState message={error} onRetry={reload} className="py-6" />}
        <ul className="mt-4 flex flex-col gap-2">
          {beds.map((bed) => {
            const band = snapshot.config.groups[bed.group];
            const v = snapshot.telemetry?.sensors.soil.find((s) => s.bedId === bed.id)?.moisturePct ?? null;
            const lastCare = lastOf(care, bed.id);
            const lastHarvest = lastOf(harvest, bed.id);
            return (
              <li key={bed.id} id={bed.id} className="scroll-mt-4">
                <button
                  type="button"
                  onClick={() => setOpenId(bed.id)}
                  className="grid w-full grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 rounded-lg border border-border p-3 text-left transition-colors hover:bg-secondary active:bg-accent md:grid-cols-[minmax(160px,1.2fr)_minmax(140px,1fr)_minmax(150px,1fr)_auto]"
                >
                  <span className="min-w-0">
                    <span className="block font-medium">
                      {bed.id} · {bed.plants.join(", ")}
                    </span>
                    <span className="block text-sm text-muted-foreground">
                      {GROUP_LABEL[bed.group]} · {fmt(bed.areaM2)} m²
                    </span>
                  </span>
                  <span className="col-span-2 flex items-center gap-3 md:col-span-1">
                    <span className="num w-10 text-right font-medium text-xl">{v === null ? "–" : `${Math.round(v)}%`}</span>
                    <MoistureBand value={v} band={band} label={`Kelembapan ${bed.name}`} className="flex-1" />
                  </span>
                  <span className="col-span-2 text-sm md:col-span-1">
                    {loading && !data ? (
                      <span className="text-muted-foreground">Memuat catatan…</span>
                    ) : (
                      <>
                        <span className="block text-muted-foreground">
                          Rawat: {lastCare ? `${CARE_LABEL[lastCare.kind].toLowerCase()}, ${fmtDate(lastCare.date)}` : "belum ada"}
                        </span>
                        <span className="block text-muted-foreground">
                          Panen: {lastHarvest ? `${fmt(lastHarvest.weightKg, 2)} kg, ${fmtDate(lastHarvest.date)}` : "belum ada"}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="col-start-2 row-start-1 flex items-center gap-2 md:col-start-auto md:row-start-auto">
                    <StatusBadge size="sm" level={soilLevel(v, band)} label={soilWord(v, band)} />
                    <TbChevronRight aria-hidden className="size-5 text-muted-foreground" />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Panel>

      <div className="flex min-w-0 flex-col gap-3 lg:col-span-4">
        {loading && !data ? <PanelSkeleton lines={4} /> : <HarvestSummary harvest={harvest} beds={beds} />}
        <Panel>
          <p className="text-sm text-muted-foreground">
            Ketuk salah satu bedeng untuk melihat riwayatnya, lalu catat perawatan atau hasil panen. Catatan tersimpan untuk
            masing-masing bedeng.
          </p>
        </Panel>
      </div>

      <BedSheet bed={beds.find((b) => b.id === openId) ?? null} care={care} harvest={harvest} onClose={close} onSaved={reload} />
    </div>
  );
}

export function BedsScreen() {
  return (
    <>
      <PageHeader title="Bedeng & catatan kebun" description="Kondisi tiap bedeng TOGA, riwayat perawatan rutin, dan hasil panen." />
      <LiveGate>
        <BedsContent />
      </LiveGate>
    </>
  );
}
