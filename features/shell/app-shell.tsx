"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/brand/brand-logo";
import type { SiteId } from "@/lib/domain/types";
import { cn } from "@/lib/utils";
import { useLive } from "../live/live-provider";
import { NAV } from "./nav";

function useActive(siteId: SiteId) {
  const pathname = usePathname();
  return (href: string) => {
    const target = `/${siteId}${href}`;
    return href === "" ? pathname === target : pathname.startsWith(target);
  };
}

function AlertCount() {
  const { snapshot } = useLive();
  const n = snapshot?.openAlerts.length ?? 0;
  if (!n) return null;
  const critical = snapshot?.openAlerts.some((a) => a.severity === "KRITIS");
  return (
    <span
      className={cn(
        "num absolute -top-1 right-0.5 min-w-5 rounded-full px-1 text-center text-[11px] leading-5 font-semibold text-white",
        critical ? "bg-danger" : "bg-warn",
      )}
    >
      {n}
      <span className="sr-only"> peringatan terbuka</span>
    </span>
  );
}

export function AppShell({ siteId, children }: { siteId: SiteId; children: React.ReactNode }) {
  const isActive = useActive(siteId);

  return (
    <div className="min-h-dvh md:pl-[92px]">
      <a
        href="#konten"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:px-3 focus:py-2"
      >
        Lewati ke konten
      </a>

      {/* Desktop rail. Icons carry a text label: kader should not have to guess. */}
      <nav
        aria-label="Menu utama"
        className="fixed inset-y-0 left-0 z-30 hidden w-[92px] flex-col items-center gap-1 border-r border-border bg-card py-4 md:flex"
      >
        <Link href={`/${siteId}`} className="mb-4 rounded-xl" aria-label="Beranda">
          <BrandLogo className="size-11" />
        </Link>
        {NAV.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.label}
              href={`/${siteId}${item.href}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex w-[76px] flex-col items-center gap-1 rounded-lg px-1 py-2.5 text-[13px] font-medium transition-colors",
                active
                  ? "bg-primary-soft text-primary"
                  : "text-muted-foreground hover:bg-secondary hover:text-foreground active:bg-accent",
              )}
            >
              <item.icon aria-hidden className="size-[22px]" />
              {item.label}
              {item.href === "/peringatan" && <AlertCount />}
            </Link>
          );
        })}
      </nav>

      <main id="konten" className="mx-auto max-w-[1320px] px-4 pt-5 pb-28 sm:px-6 md:pb-10 lg:px-7 lg:pt-6">
        {children}
      </main>

      {/* Mobile bottom bar: thumb-reachable, 56px tall targets. */}
      <nav
        aria-label="Menu utama"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-card pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV.map((item) => {
          const active = isActive(item.href);
          return (
            <Link
              key={item.label}
              href={`/${siteId}${item.href}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-medium",
                active ? "text-primary" : "text-muted-foreground active:bg-secondary",
              )}
            >
              <span className={cn("grid h-7 w-14 place-items-center rounded-full", active && "bg-primary-soft")}>
                <item.icon aria-hidden className="size-[22px]" />
              </span>
              {item.label}
              {item.href === "/peringatan" && <AlertCount />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
