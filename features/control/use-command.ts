"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api-client";
import type { ControlConfig, OperatingMode, PumpState } from "@/lib/domain/types";
import { useLive } from "../live/live-provider";

/** Sends a control command and reports the outcome in plain language. */
export function useCommand() {
  const { sendCommand, snapshot } = useLive();
  const [busy, setBusy] = useState(false);

  async function run(cmd: { mode: OperatingMode; pumpState?: PumpState; config?: ControlConfig }, successText: string) {
    if (!snapshot) return false;
    setBusy(true);
    try {
      const pending = await sendCommand({ ...cmd, config: cmd.config ?? snapshot.config });
      if (pending.delivery === "QUEUED") {
        toast.warning("Perintah disimpan, alat sedang offline", {
          description: "Akan dijalankan otomatis begitu alat tersambung lagi.",
        });
      } else {
        toast.success(successText, { description: "Menunggu konfirmasi dari alat di kebun." });
      }
      return true;
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Perintah gagal dikirim.";
      if (err instanceof ApiError && err.code === "INTERLOCK") toast.error("Pompa terkunci", { description: msg });
      else toast.error("Perintah tidak terkirim", { description: msg });
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { run, busy };
}
