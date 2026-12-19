"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useLocalSetting } from "@/hooks/use-local-setting";
import { api } from "@/lib/api-client";
import type { ControlConfig, LiveSnapshot, OperatingMode, PendingCommand, PumpState, Role, SiteId } from "@/lib/domain/types";

export type StreamState = "connecting" | "live" | "reconnecting" | "failed";

interface LiveContextValue {
  siteId: SiteId;
  snapshot: LiveSnapshot | null;
  stream: StreamState;
  /** serverTime - clientTime, so "X detik lalu" is right even if the phone clock is off. */
  clockOffsetMs: number;
  reconnect: () => void;
  role: Role;
  setRole: (r: Role) => void;
  sendCommand: (cmd: { mode: OperatingMode; pumpState?: PumpState; config?: ControlConfig }) => Promise<PendingCommand>;
}

const LiveContext = createContext<LiveContextValue | null>(null);

const ROLE_KEY = "toga-demo-role";
/** The hub pushes at least every 5 s; 20 s of silence means the stream is dead even if the socket looks open. */
const STALE_AFTER_MS = 20_000;
const MAX_BACKOFF_MS = 30_000;

export function LiveProvider({ siteId, children }: { siteId: SiteId; children: React.ReactNode }) {
  const [snapshot, setSnapshot] = useState<LiveSnapshot | null>(null);
  const [stream, setStream] = useState<StreamState>("connecting");
  const [clockOffsetMs, setClockOffset] = useState(0);
  const [savedRole, setSavedRole] = useLocalSetting(ROLE_KEY, "KADER");
  const role: Role = savedRole === "TEKNIS" || savedRole === "PENGAMAT" ? savedRole : "KADER";
  const setRole = setSavedRole as (r: Role) => void;
  const reconnectRef = useRef<() => void>(() => {});

  useEffect(() => {
    let es: EventSource | null = null;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    let lastMessageAt = 0;
    let disposed = false;

    const connect = () => {
      if (disposed) return;
      clearTimeout(retryTimer);
      es?.close();
      es = new EventSource(`/api/sites/${siteId}/stream`);
      es.addEventListener("snapshot", (e) => {
        attempt = 0;
        lastMessageAt = Date.now();
        try {
          const snap = JSON.parse((e as MessageEvent<string>).data) as LiveSnapshot;
          setSnapshot(snap);
          setClockOffset(Date.parse(snap.serverTime) - Date.now());
          setStream("live");
        } catch {
          // A truncated frame on a bad connection: skip it, the next one arrives in 5 s.
        }
      });
      es.onerror = () => {
        // CONNECTING: the browser is already retrying on its own.
        // CLOSED: it gave up (e.g. server returned an error), so we take over with backoff.
        if (es?.readyState === EventSource.CLOSED) scheduleRetry();
        else setStream((s) => (s === "connecting" ? s : "reconnecting"));
      };
    };

    const scheduleRetry = () => {
      es?.close();
      attempt += 1;
      const delay = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempt);
      setStream(attempt > 4 ? "failed" : "reconnecting");
      clearTimeout(retryTimer);
      retryTimer = setTimeout(connect, delay);
    };

    const watchdog = setInterval(() => {
      if (lastMessageAt && Date.now() - lastMessageAt > STALE_AFTER_MS) {
        lastMessageAt = Date.now(); // avoid stacking retries while the next attempt runs
        scheduleRetry();
      }
    }, 5_000);

    const onOnline = () => {
      attempt = 0;
      connect();
    };
    window.addEventListener("online", onOnline);
    reconnectRef.current = () => {
      attempt = 0;
      setStream("connecting");
      connect();
    };

    // Initial state is already "connecting": the provider is keyed by siteId, so it remounts per site.
    connect();

    return () => {
      disposed = true;
      es?.close();
      clearTimeout(retryTimer);
      clearInterval(watchdog);
      window.removeEventListener("online", onOnline);
    };
  }, [siteId]);

  const sendCommand = useCallback<LiveContextValue["sendCommand"]>(
    async (cmd) => {
      const res = await api<{ pending: PendingCommand }>(`/api/sites/${siteId}/command`, {
        body: { mode: cmd.mode, pumpState: cmd.pumpState ?? "OFF", config: cmd.config },
        role,
      });
      return res.pending;
    },
    [siteId, role],
  );

  const reconnect = useCallback(() => reconnectRef.current(), []);

  const value = useMemo(
    () => ({ siteId, snapshot, stream, clockOffsetMs, reconnect, role, setRole, sendCommand }),
    [siteId, snapshot, stream, clockOffsetMs, reconnect, role, setRole, sendCommand],
  );
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLive(): LiveContextValue {
  const ctx = useContext(LiveContext);
  if (!ctx) throw new Error("useLive must be used inside <LiveProvider>");
  return ctx;
}
