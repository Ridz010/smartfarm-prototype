"use client";

import { ErrorState, Panel } from "@/components/common/panel";

/** Error boundary for every site screen: keeps the navigation usable if one screen crashes. */
export default function SiteError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <Panel className="mt-6">
      <ErrorState
        title="Halaman ini mengalami gangguan"
        message={`Menu lain tetap bisa dipakai. Jika berulang, laporkan ke tim teknis${error.digest ? ` dengan kode ${error.digest}` : ""}.`}
        onRetry={reset}
      />
    </Panel>
  );
}
