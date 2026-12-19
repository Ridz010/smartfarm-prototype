"use client";

import { usePathname, useRouter } from "next/navigation";
import { TbCloudOff, TbInfoCircle, TbMapPin, TbRefresh, TbUserCircle } from "react-icons/tb";
import { BrandLogo } from "@/components/brand/brand-logo";
import { StatusDot } from "@/components/common/status";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SITE_IDS, SITES } from "@/lib/domain/sites";
import type { Role, SiteId } from "@/lib/domain/types";
import { useLive } from "../live/live-provider";

const ROLE_LABEL: Record<Role, string> = {
  KADER: "Kader",
  TEKNIS: "Tim Teknis",
  PENGAMAT: "Pengamat",
};

function SiteSwitcher() {
  const { siteId } = useLive();
  const router = useRouter();
  const pathname = usePathname();
  return (
    <Select
      value={siteId}
      onValueChange={(next) => router.push(pathname.replace(/^\/(rt\d+)/, `/${next}`))}
    >
      <SelectTrigger aria-label="Pilih titik lokasi" className="h-11 min-w-[200px] bg-card md:h-10">
        <TbMapPin aria-hidden className="text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {SITE_IDS.map((id) => (
          <SelectItem key={id} value={id}>
            {SITES[id].shortName} · {SITES[id].role}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function RoleSelect() {
  const { role, setRole } = useLive();
  return (
    <Select value={role} onValueChange={(v) => setRole(v as Role)}>
      <SelectTrigger aria-label="Peran pengguna (simulasi, belum ada login)" className="h-11 bg-card md:h-10">
        <TbUserCircle aria-hidden className="text-muted-foreground" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(Object.keys(ROLE_LABEL) as Role[]).map((r) => (
          <SelectItem key={r} value={r}>
            {ROLE_LABEL[r]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function StreamChip() {
  const { stream, reconnect } = useLive();
  if (stream === "live") {
    return (
      <span className="inline-flex h-10 items-center gap-2 rounded-lg px-1 text-sm text-muted-foreground">
        <StatusDot level="aman" /> Data langsung
      </span>
    );
  }
  if (stream === "failed") {
    return (
      <Button variant="outline" size="sm" onClick={reconnect} className="border-danger/40 text-danger">
        <TbCloudOff aria-hidden /> Terputus, sambung ulang
      </Button>
    );
  }
  return (
    <span role="status" className="inline-flex h-10 items-center gap-2 px-1 text-sm text-warn">
      <TbRefresh aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
      {stream === "connecting" ? "Menghubungkan…" : "Menyambung ulang…"}
    </span>
  );
}

/** Honest labelling: anything not from real field sensors says so. */
function SimulationNotice() {
  const { snapshot } = useLive();
  if (!snapshot) return null;
  const simulated = snapshot.source !== "MQTT";
  if (!simulated && !snapshot.demoData) return null;
  // Plain sentence for kader; the technical source stays in the tooltip-free title for the team.
  const what = simulated && snapshot.demoData
    ? "Angka di layar ini berasal dari simulasi dan data contoh"
    : simulated
      ? "Angka sensor di layar ini berasal dari simulasi"
      : "Catatan harian, panen, dan perawatan masih data contoh";
  const source =
    snapshot.source === "HTTP_SIMULATOR" ? "Sumber: skrip simulator ESP32" : simulated ? "Sumber: simulator bawaan, HiveMQ belum diisi" : undefined;
  return (
    <p className="mt-3 flex items-start gap-2 rounded-lg bg-secondary px-3 py-2 text-sm text-muted-foreground" title={source}>
      <TbInfoCircle aria-hidden className="mt-0.5 size-4 shrink-0" />
      <span>
        <strong className="font-medium text-foreground">Versi uji coba.</strong> {what}, bukan dari kebun.
      </span>
    </p>
  );
}

export function PageHeader({ title, description }: { title: string; description?: React.ReactNode }) {
  const { siteId } = useLive();
  return (
    <header className="mb-5 lg:mb-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <BrandLogo className="size-10 md:hidden" />
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{SITES[siteId as SiteId].name}</p>
            <h1 className="text-[28px] leading-tight font-medium text-foreground sm:text-[32px]">{title}</h1>
          </div>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
          <StreamChip />
          <SiteSwitcher />
          <RoleSelect />
        </div>
      </div>
      {description && <div className="mt-1.5 max-w-3xl text-base text-muted-foreground">{description}</div>}
      <SimulationNotice />
    </header>
  );
}
