import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { PanelSkeleton } from "@/components/common/panel";
import { LiveProvider } from "@/features/live/live-provider";
import { AppShell } from "@/features/shell/app-shell";
import { isSiteId, SITE_IDS } from "@/lib/domain/sites";

export function generateStaticParams() {
  return SITE_IDS.map((siteId) => ({ siteId }));
}

/**
 * `params` is read inside <Suspense>, not at the top of the layout: with Partial
 * Prefetching every site (rt03, rt09) then shares one prefetched App Shell, and
 * only the site-specific part streams in after navigation.
 */
export default function SiteLayout({ children, params }: LayoutProps<"/[siteId]">) {
  return (
    <Suspense fallback={<ShellFallback />}>
      <SiteScope params={params}>{children}</SiteScope>
    </Suspense>
  );
}

async function SiteScope({ params, children }: { params: Promise<{ siteId: string }>; children: React.ReactNode }) {
  const { siteId } = await params;
  if (!isSiteId(siteId)) notFound();
  return (
    <LiveProvider key={siteId} siteId={siteId}>
      <AppShell siteId={siteId}>{children}</AppShell>
    </LiveProvider>
  );
}

/** Same geometry as AppShell so nothing jumps when the real shell arrives. */
function ShellFallback() {
  return (
    <div className="min-h-dvh md:pl-[92px]" aria-busy="true">
      <div className="fixed inset-y-0 left-0 hidden w-[92px] flex-col items-center border-r border-border bg-card py-4 md:flex">
        <BrandLogo className="size-11" />
      </div>
      <div className="mx-auto max-w-[1480px] px-3 pt-4 sm:px-5 lg:px-7 lg:pt-6">
        <div className="mb-5 h-16" />
        <div className="grid gap-3 lg:grid-cols-12">
          <PanelSkeleton className="lg:col-span-5" lines={5} />
          <PanelSkeleton className="lg:col-span-7" lines={8} />
        </div>
      </div>
    </div>
  );
}
