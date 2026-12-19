"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useKaderName } from "@/hooks/use-kader-name";
import { api, ApiError } from "@/lib/api-client";
import type { Bed, BedCareLog, HarvestLog } from "@/lib/domain/types";
import { todayWita } from "@/lib/format";
import { useLive } from "../live/live-provider";
import { CARE_LABEL, PART_LABEL, QUALITY_LABEL } from "./labels";

function useSubmit(onSaved: () => void) {
  const { siteId, role } = useLive();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function submit(body: Record<string, unknown>, okText: string) {
    setBusy(true);
    setError(null);
    try {
      await api(`/api/sites/${siteId}/garden`, { role, body });
      toast.success(okText);
      onSaved();
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan catatan.");
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { submit, busy, error, readOnly: role === "PENGAMAT" };
}

function ReadOnlyNote() {
  return <p className="rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground">Peran pengamat hanya bisa melihat catatan.</p>;
}

export function CareForm({ bed, onSaved }: { bed: Bed; onSaved: () => void }) {
  const { submit, busy, error, readOnly } = useSubmit(onSaved);
  const [name, setName, remember] = useKaderName();
  const [date, setDate] = useState(() => todayWita());
  const [kind, setKind] = useState<BedCareLog["kind"]>("PENYIANGAN");
  const [note, setNote] = useState("");
  if (readOnly) return <ReadOnlyNote />;

  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await submit({ type: "care", bedId: bed.id, date, kind, note, by: name }, `Perawatan ${bed.name} tercatat`);
        if (ok) {
          remember(name);
          setNote("");
        }
      }}
    >
      <p className="font-medium">Tambah catatan perawatan</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="care-date">Tanggal</Label>
          <Input id="care-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="care-kind">Kegiatan</Label>
          <Select value={kind} onValueChange={(v) => setKind(v as BedCareLog["kind"])}>
            <SelectTrigger id="care-kind" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(CARE_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="care-note">Catatan</Label>
        <Textarea id="care-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: daun bawah menguning, dipangkas" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="care-by">Nama kader</Label>
        <Input id="care-by" required value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={busy} className="justify-self-start">
        {busy ? "Menyimpan…" : "Simpan perawatan"}
      </Button>
    </form>
  );
}

export function HarvestForm({ bed, onSaved }: { bed: Bed; onSaved: () => void }) {
  const { submit, busy, error, readOnly } = useSubmit(onSaved);
  const [name, setName, remember] = useKaderName();
  const [date, setDate] = useState(() => todayWita());
  const [plant, setPlant] = useState(bed.plants[0]);
  const [part, setPart] = useState<HarvestLog["part"]>(bed.group === "rimpang" ? "RIMPANG" : bed.group === "bunga" ? "BUNGA" : "DAUN");
  const [weight, setWeight] = useState("");
  const [quality, setQuality] = useState<HarvestLog["quality"]>("BAIK");
  const [note, setNote] = useState("");
  if (readOnly) return <ReadOnlyNote />;

  return (
    <form
      className="grid gap-3 rounded-lg border border-border p-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const kg = Number(weight.replace(",", "."));
        const ok = await submit(
          { type: "harvest", bedId: bed.id, date, plant, part, weightKg: kg, quality, note, by: name },
          `Panen ${plant} tercatat`,
        );
        if (ok) {
          remember(name);
          setWeight("");
          setNote("");
        }
      }}
    >
      <p className="font-medium">Tambah catatan panen</p>
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="hv-date">Tanggal</Label>
          <Input id="hv-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="hv-plant">Tanaman</Label>
          <Select value={plant} onValueChange={setPlant}>
            <SelectTrigger id="hv-plant" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {bed.plants.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="hv-part">Bagian dipanen</Label>
          <Select value={part} onValueChange={(v) => setPart(v as HarvestLog["part"])}>
            <SelectTrigger id="hv-part" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(PART_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="hv-kg">Bobot (kg)</Label>
          <Input
            id="hv-kg"
            required
            inputMode="decimal"
            pattern="[0-9]+([,.][0-9]+)?"
            title="Angka, contoh 1,5"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="contoh 1,5"
          />
        </div>
        <div className="col-span-2 grid gap-1.5">
          <Label htmlFor="hv-q">Kualitas</Label>
          <Select value={quality} onValueChange={(v) => setQuality(v as HarvestLog["quality"])}>
            <SelectTrigger id="hv-q" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Object.entries(QUALITY_LABEL).map(([k, v]) => (
                <SelectItem key={k} value={k}>
                  {v}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="hv-note">Catatan kualitas</Label>
        <Textarea id="hv-note" rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: rimpang besar, tidak ada busuk" />
      </div>
      <div className="grid gap-1.5">
        <Label htmlFor="hv-by">Nama kader</Label>
        <Input id="hv-by" required value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" disabled={busy} className="justify-self-start">
        {busy ? "Menyimpan…" : "Simpan panen"}
      </Button>
    </form>
  );
}
