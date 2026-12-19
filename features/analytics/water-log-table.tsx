"use client";

import { useMemo, useState } from "react";
import { TbChevronLeft, TbChevronRight, TbDownload, TbTableOff } from "react-icons/tb";
import { EmptyState } from "@/components/common/panel";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Bed, DailyWaterLog } from "@/lib/domain/types";
import { fmt, fmtDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PHASE_COLOR } from "./charts";

const PAGE = 12;

export function WaterLogTable({ logs, beds, siteId }: { logs: DailyWaterLog[]; beds: Bed[]; siteId: string }) {
  const [phase, setPhase] = useState<"ALL" | "AWAL" | "PASCA">("ALL");
  const [bed, setBed] = useState<string>("ALL");
  const [page, setPage] = useState(0);

  const rows = useMemo(
    () =>
      logs
        .filter((l) => (phase === "ALL" ? true : l.phase === phase))
        .filter((l) => (bed === "ALL" ? true : l.bedId === bed))
        .sort((a, b) => b.date.localeCompare(a.date) || a.bedId.localeCompare(b.bedId)),
    [logs, phase, bed],
  );
  const pages = Math.max(1, Math.ceil(rows.length / PAGE));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * PAGE, current * PAGE + PAGE);

  const qs = new URLSearchParams();
  if (phase !== "ALL") qs.set("phase", phase);
  if (bed !== "ALL") qs.set("bed", bed);
  const exportHref = `/api/sites/${siteId}/water-logs/export${qs.size ? `?${qs}` : ""}`;

  return (
    <div>
      <div className="flex flex-wrap items-end gap-2">
        <div className="grid gap-1">
          <label htmlFor="f-phase" className="text-sm font-medium">
            Periode
          </label>
          <Select value={phase} onValueChange={(v) => { setPhase(v as typeof phase); setPage(0); }}>
            <SelectTrigger id="f-phase" className="h-11 w-[200px] md:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua (28 hari)</SelectItem>
              <SelectItem value="AWAL">14 hari awal</SelectItem>
              <SelectItem value="PASCA">14 hari pascainstalasi</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1">
          <label htmlFor="f-bed" className="text-sm font-medium">
            Bedeng
          </label>
          <Select value={bed} onValueChange={(v) => { setBed(v); setPage(0); }}>
            <SelectTrigger id="f-bed" className="h-11 w-[200px] md:h-10">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua bedeng</SelectItem>
              {beds.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.id} · {b.plants.join(", ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button asChild variant="outline" className="ml-auto">
          {/* Route handler download: a plain <a>, not <Link>. */}
          <a href={exportHref} download>
            <TbDownload aria-hidden /> Export CSV
          </a>
        </Button>
      </div>

      {rows.length === 0 ? (
        <EmptyState icon={TbTableOff} title="Belum ada log untuk pilihan ini">
          Log harian terisi otomatis setiap tengah malam dari data alat.
        </EmptyState>
      ) : (
        <>
          <div className="mt-3 overflow-x-auto rounded-xl border border-border">
            <Table className="num min-w-[960px] text-sm">
              <TableHeader className="bg-secondary">
                <TableRow>
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Bedeng</TableHead>
                  <TableHead className="text-right">Luas</TableHead>
                  <TableHead className="text-right">Air</TableHead>
                  <TableHead className="text-right">L/m²</TableHead>
                  <TableHead className="text-right">Siklus</TableHead>
                  <TableHead className="text-right">Kerja manual</TableHead>
                  <TableHead className="text-right">Tanah</TableHead>
                  <TableHead>Hujan</TableHead>
                  <TableHead className="text-right">pH / NTU</TableHead>
                  <TableHead>Gangguan & tindakan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {shown.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell className="whitespace-nowrap">
                      <span className="mr-2 inline-block size-2.5 rounded-sm" style={{ background: PHASE_COLOR[l.phase] }} aria-hidden />
                      {fmtDate(l.date, { day: "numeric", month: "short" })}
                      <span className="sr-only">, {l.phase === "AWAL" ? "14 hari awal" : "pascainstalasi"}</span>
                    </TableCell>
                    <TableCell>{l.bedId}</TableCell>
                    <TableCell className="text-right">{fmt(l.areaM2)} m²</TableCell>
                    <TableCell className="text-right">{fmt(l.liters)} L</TableCell>
                    <TableCell className="text-right font-medium">{fmt(l.liters / l.areaM2, 2)}</TableCell>
                    <TableCell className={cn("text-right", l.cyclesActual < l.cyclesPlanned && "text-warn")}>
                      {l.cyclesActual}/{l.cyclesPlanned}
                    </TableCell>
                    <TableCell className="text-right">{l.manualMinutes} mnt</TableCell>
                    <TableCell className="text-right">{l.soilMoistureAvgPct}%</TableCell>
                    <TableCell>{l.rained ? "Ya" : "Tidak"}</TableCell>
                    <TableCell className="text-right">
                      {fmt(l.waterPh, 1)} / {fmt(l.turbidityNtu, 1)}
                    </TableCell>
                    <TableCell className="max-w-[260px] whitespace-normal">
                      {l.disruption ? (
                        <>
                          <span className="text-foreground">{l.disruption}.</span>{" "}
                          <span className="text-muted-foreground">{l.action}</span>
                        </>
                      ) : (
                        <span className="text-muted-foreground">Normal</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 text-sm">
            <p className="num text-muted-foreground">
              {current * PAGE + 1}–{Math.min(rows.length, (current + 1) * PAGE)} dari {rows.length} baris
            </p>
            <div className="flex gap-1">
              <Button variant="outline" size="icon" aria-label="Halaman sebelumnya" disabled={current === 0} onClick={() => setPage(current - 1)}>
                <TbChevronLeft aria-hidden />
              </Button>
              <Button variant="outline" size="icon" aria-label="Halaman berikutnya" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
                <TbChevronRight aria-hidden />
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
