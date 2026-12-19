"use client";

import { useMemo, useState } from "react";
import { TbBellOff, TbCheck, TbCircleCheck, TbHistory } from "react-icons/tb";
import { toast } from "sonner";
import { EmptyState, ErrorState, Panel, PanelSkeleton } from "@/components/common/panel";
import { StatusBadge } from "@/components/common/status";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { useKaderName } from "@/hooks/use-kader-name";
import { api, ApiError } from "@/lib/api-client";
import { ALERT_COPY, SEVERITY_LABEL } from "@/lib/domain/alert-catalog";
import type { Alert, AlertSeverity } from "@/lib/domain/types";
import { fmtAgo, fmtDateTime } from "@/lib/format";
import { useAgeSec } from "@/components/common/freshness";
import { useLive } from "../live/live-provider";
import { useSiteData } from "../live/use-site-data";
import { PageHeader } from "../shell/page-header";

function Opened({ iso }: { iso: string }) {
  const { clockOffsetMs } = useLive();
  const age = useAgeSec(iso, clockOffsetMs);
  return (
    <span className="num">
      {fmtDateTime(iso)}
      {age !== null && ` · ${fmtAgo(age)}`}
    </span>
  );
}

function ResolveDialog({ alert, onClose, onDone }: { alert: Alert | null; onClose: () => void; onDone: () => void }) {
  const { siteId, role } = useLive();
  const [name, setName, remember] = useKaderName();
  const [note, setNote] = useState("");
  const [logFilter, setLogFilter] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const filterRelated = alert ? ALERT_COPY[alert.type].filterRelated : false;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!alert) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/api/sites/${siteId}/alerts/${encodeURIComponent(alert.id)}`, {
        method: "PATCH",
        role,
        body: { by: name, note, logFilter: filterRelated && logFilter },
      });
      remember(name);
      toast.success("Peringatan ditandai selesai", {
        description: filterRelated && logFilter ? "Perawatan saringan ikut tercatat." : undefined,
      });
      setNote("");
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={Boolean(alert)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        {alert && (
          <form onSubmit={submit} className="grid gap-4">
            <DialogHeader>
              <DialogTitle>Tandai selesai</DialogTitle>
              <DialogDescription>{alert.title}</DialogDescription>
            </DialogHeader>
            {alert.conditionActive && (
              <p className="rounded-lg bg-warn-soft px-3 py-2 text-sm text-warn">
                Sensor masih membaca kondisi ini. Tutup hanya jika sudah ditangani di lapangan.
              </p>
            )}
            <div className="grid gap-1.5">
              <Label htmlFor="rs-note">Apa yang sudah dilakukan?</Label>
              <Textarea
                id="rs-note"
                required
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Contoh: saringan awal dibilas, pipa sedot di sungai dibersihkan dari daun"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="rs-by">Nama kader</Label>
              <Input id="rs-by" required value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            {filterRelated && (
              <label htmlFor="rs-filter" className="flex min-h-11 items-center gap-2.5 text-sm">
                <input
                  id="rs-filter"
                  type="checkbox"
                  checked={logFilter}
                  onChange={(e) => setLogFilter(e.target.checked)}
                  className="size-5 accent-[var(--primary)]"
                />
                Catat juga sebagai perawatan saringan
              </label>
            )}
            {error && (
              <p role="alert" className="text-sm text-danger">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={onClose}>
                Batal
              </Button>
              <Button type="submit" disabled={busy}>
                <TbCheck aria-hidden /> {busy ? "Menyimpan…" : "Simpan & tutup peringatan"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function AlertItem({ alert, onResolve, readOnly }: { alert: Alert; onResolve?: () => void; readOnly: boolean }) {
  const copy = ALERT_COPY[alert.type];
  const resolved = Boolean(alert.resolvedAt);
  return (
    <li>
      <Panel as="article" className={!resolved && alert.severity === "KRITIS" ? "border-danger/40" : undefined}>
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge size="sm" level={resolved ? "idle" : alert.severity === "KRITIS" ? "bahaya" : "cek"} label={SEVERITY_LABEL[alert.severity]} />
          {!resolved && (
            <span className={`text-sm ${alert.conditionActive ? "text-muted-foreground" : "font-medium text-ok"}`}>
              {alert.conditionActive ? "Kondisi masih terjadi" : "Kondisi sudah normal, tinggal ditutup"}
            </span>
          )}
          <span className="ml-auto text-sm text-muted-foreground">
            <Opened iso={alert.openedAt} />
          </span>
        </div>
        <h3 className="mt-2 font-medium text-xl leading-snug">{alert.title}</h3>
        <p className="text-sm text-muted-foreground">{alert.detail}</p>

        {resolved ? (
          <div className="mt-3 flex items-start gap-2 rounded-xl bg-ok-soft px-3 py-2 text-sm">
            <TbCircleCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
            <p>
              <span className="font-medium">Ditangani {alert.resolvedBy}</span>
              {alert.resolvedAt && <span className="num text-muted-foreground"> · {fmtDateTime(alert.resolvedAt)}</span>}
              <br />
              {alert.resolutionNote}
            </p>
          </div>
        ) : (
          <>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-[15px]">
              {copy.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Button onClick={onResolve} disabled={readOnly}>
                <TbCheck aria-hidden /> {copy.filterRelated ? "Tandai selesai / catat perawatan" : "Tandai selesai"}
              </Button>
              {readOnly && <span className="text-sm text-muted-foreground">Peran pengamat hanya bisa melihat.</span>}
            </div>
          </>
        )}
      </Panel>
    </li>
  );
}

export function AlertsScreen() {
  const { snapshot, role } = useLive();
  // Refetch whenever the set of open alerts or their state changes on the live stream.
  const liveKey = snapshot?.openAlerts.map((a) => `${a.id}:${a.conditionActive}`).join("|") ?? "";
  const { data, error, loading, reload } = useSiteData<{ alerts: Alert[] }>("/alerts", liveKey);
  const [severity, setSeverity] = useState<"ALL" | AlertSeverity>("ALL");
  const [resolving, setResolving] = useState<Alert | null>(null);

  const { open, done } = useMemo(() => {
    const all = (data?.alerts ?? []).filter((a) => severity === "ALL" || a.severity === severity);
    const rank = (a: Alert) => (a.severity === "KRITIS" ? 0 : 1);
    return {
      open: all.filter((a) => !a.resolvedAt).sort((a, b) => rank(a) - rank(b) || b.openedAt.localeCompare(a.openedAt)),
      done: all.filter((a) => a.resolvedAt).sort((a, b) => (b.resolvedAt ?? "").localeCompare(a.resolvedAt ?? "")),
    };
  }, [data, severity]);

  return (
    <>
      <PageHeader
        title="Peringatan & gangguan"
        description="Setiap peringatan berisi langkah penanganan singkat. Tandai selesai setelah dicek di kebun."
      />
      {loading && !data ? (
        <div className="grid gap-3">
          <PanelSkeleton lines={4} />
          <PanelSkeleton lines={4} />
        </div>
      ) : error ? (
        <Panel>
          <ErrorState message={error} onRetry={reload} />
        </Panel>
      ) : (
        <Tabs defaultValue="open">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <TabsList>
              <TabsTrigger value="open" className="min-h-10 px-4">
                Terbuka ({open.length})
              </TabsTrigger>
              <TabsTrigger value="done" className="min-h-10 px-4">
                Selesai ({done.length})
              </TabsTrigger>
            </TabsList>
            <Select value={severity} onValueChange={(v) => setSeverity(v as typeof severity)}>
              <SelectTrigger aria-label="Saring tingkat peringatan" className="h-11 w-[180px] bg-card md:h-10">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua tingkat</SelectItem>
                <SelectItem value="KRITIS">Kritis</SelectItem>
                <SelectItem value="PERINGATAN">Peringatan</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <TabsContent value="open" className="mt-3">
            {open.length === 0 ? (
              <Panel>
                <EmptyState icon={TbBellOff} title="Tidak ada peringatan terbuka">
                  Semua kondisi dalam batas aman, atau sudah ditangani kader.
                </EmptyState>
              </Panel>
            ) : (
              <ul className="grid gap-3 xl:grid-cols-2">
                {open.map((a) => (
                  <AlertItem key={a.id} alert={a} onResolve={() => setResolving(a)} readOnly={role === "PENGAMAT"} />
                ))}
              </ul>
            )}
          </TabsContent>
          <TabsContent value="done" className="mt-3">
            {done.length === 0 ? (
              <Panel>
                <EmptyState icon={TbHistory} title="Belum ada riwayat penanganan" />
              </Panel>
            ) : (
              <ul className="grid gap-3 xl:grid-cols-2">
                {done.map((a) => (
                  <AlertItem key={a.id} alert={a} readOnly />
                ))}
              </ul>
            )}
          </TabsContent>
        </Tabs>
      )}
      <ResolveDialog
        alert={resolving}
        onClose={() => setResolving(null)}
        onDone={() => {
          setResolving(null);
          reload();
        }}
      />
    </>
  );
}
