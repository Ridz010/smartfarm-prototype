"use client";

import { useState } from "react";
import { TbFilter, TbPlus } from "react-icons/tb";
import { toast } from "sonner";
import { EmptyState } from "@/components/common/panel";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useKaderName } from "@/hooks/use-kader-name";
import { api, ApiError } from "@/lib/api-client";
import type { FilterMaintenanceLog } from "@/lib/domain/types";
import { fmt, fmtDate, todayWita } from "@/lib/format";
import { useLive } from "../live/live-provider";

export const FILTER_KIND_LABEL: Record<FilterMaintenanceLog["kind"], string> = {
  BERSIHKAN_SARINGAN: "Bersihkan saringan",
  GANTI_MEDIA: "Ganti media saringan",
  KURAS_TANDON: "Kuras tandon",
  CEK_INTAKE: "Cek pipa sedot di sungai",
};

function FilterLogDialog({ onSaved }: { onSaved: () => void }) {
  const { siteId, role, snapshot } = useLive();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [name, setName, rememberName] = useKaderName();
  const [form, setForm] = useState({ date: "", kind: "BERSIHKAN_SARINGAN", before: "", after: "", note: "" });
  const [error, setError] = useState<string | null>(null);
  const readOnly = role === "PENGAMAT";

  const onOpenChange = (o: boolean) => {
    setOpen(o);
    if (o) {
      setError(null);
      const now = snapshot?.telemetry?.sensors.turbidityNtu;
      setForm({ date: todayWita(), kind: "BERSIHKAN_SARINGAN", before: now !== undefined ? String(now) : "", after: "", note: "" });
    }
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const toNum = (s: string) => (s.trim() === "" ? null : Number(s.replace(",", ".")));
    setBusy(true);
    setError(null);
    try {
      await api(`/api/sites/${siteId}/filter-logs`, {
        role,
        body: {
          date: form.date,
          kind: form.kind,
          turbidityBeforeNtu: toNum(form.before),
          turbidityAfterNtu: toNum(form.after),
          by: name,
          note: form.note,
        },
      });
      rememberName(name);
      toast.success("Perawatan saringan tercatat");
      setOpen(false);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan catatan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant="outline" disabled={readOnly} title={readOnly ? "Peran pengamat hanya bisa melihat" : undefined}>
          <TbPlus aria-hidden /> Catat perawatan
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <form onSubmit={submit} className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Catat perawatan saringan</DialogTitle>
            <DialogDescription>Isi setelah saringan atau tandon selesai dirawat.</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="fl-date">Tanggal</Label>
              <Input id="fl-date" type="date" required value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="fl-kind">Jenis</Label>
              <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v })}>
                <SelectTrigger id="fl-kind" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(FILTER_KIND_LABEL).map(([k, v]) => (
                    <SelectItem key={k} value={k}>
                      {v}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="fl-before">Kekeruhan sebelum (NTU)</Label>
              <Input id="fl-before" inputMode="decimal" value={form.before} onChange={(e) => setForm({ ...form, before: e.target.value })} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="fl-after">Kekeruhan sesudah (NTU)</Label>
              <Input id="fl-after" inputMode="decimal" placeholder="opsional" value={form.after} onChange={(e) => setForm({ ...form, after: e.target.value })} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="fl-by">Nama kader</Label>
            <Input id="fl-by" required autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="fl-note">Catatan</Label>
            <Textarea id="fl-note" rows={2} placeholder="Contoh: lumpur tebal di saringan awal" value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          {error && (
            <p role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={busy}>
              {busy ? "Menyimpan…" : "Simpan catatan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function FilterLogSection({ logs, onSaved }: { logs: FilterMaintenanceLog[]; onSaved: () => void }) {
  return (
    <div>
      <div className="flex justify-end">
        <FilterLogDialog onSaved={onSaved} />
      </div>
      {logs.length === 0 ? (
        <EmptyState icon={TbFilter} title="Belum ada catatan perawatan saringan">
          Catat setiap kali saringan dibersihkan, supaya kenaikan kekeruhan bisa dibandingkan.
        </EmptyState>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-border">
          {logs.map((l) => (
            <li key={l.id} className="grid gap-1 py-3 sm:grid-cols-[120px_1fr_auto] sm:items-baseline sm:gap-4">
              <span className="num text-sm text-muted-foreground">{fmtDate(l.date, { day: "numeric", month: "short", year: "numeric" })}</span>
              <div>
                <p className="font-medium">{FILTER_KIND_LABEL[l.kind]}</p>
                {l.note && <p className="text-sm text-muted-foreground">{l.note}</p>}
                <p className="text-xs text-muted-foreground">oleh {l.by}</p>
              </div>
              <span className="num text-sm">
                {l.turbidityBeforeNtu !== null ? `${fmt(l.turbidityBeforeNtu, 1)} NTU` : ""}
                {l.turbidityAfterNtu !== null ? ` → ${fmt(l.turbidityAfterNtu, 1)} NTU` : ""}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
