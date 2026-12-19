"use client";

import { ErrorState, Panel, PanelSkeleton } from "@/components/common/panel";
import { useLive } from "./live-provider";

/** Loading skeleton until the first snapshot; an error card if the stream cannot be opened. */
export function LiveGate({ children, skeleton }: { children: React.ReactNode; skeleton?: React.ReactNode }) {
  const { snapshot, stream, reconnect } = useLive();
  if (snapshot) return <>{children}</>;
  if (stream === "failed") {
    return (
      <Panel>
        <ErrorState
          title="Tidak bisa terhubung ke server"
          message="Dasbor akan mencoba lagi otomatis. Jika sinyal di kebun lemah, tunggu sebentar atau tekan muat ulang."
          onRetry={reconnect}
        />
      </Panel>
    );
  }
  return (
    <>
      {skeleton ?? (
        <div className="grid gap-3 lg:grid-cols-2">
          <PanelSkeleton lines={4} />
          <PanelSkeleton lines={4} />
          <PanelSkeleton lines={3} />
          <PanelSkeleton lines={3} />
        </div>
      )}
    </>
  );
}
