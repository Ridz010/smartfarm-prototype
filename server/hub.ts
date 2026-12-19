import "server-only";
import { EventEmitter } from "node:events";
import { ALERT_COPY } from "@/lib/domain/alert-catalog";
import { bedsForSite, DEFAULT_CONFIG, SITE_IDS, SITES } from "@/lib/domain/sites";
import type {
  Alert,
  Bed,
  CommandPayload,
  ConnectionStatus,
  ControlConfig,
  DailyWaterLog,
  DataSource,
  LiveSnapshot,
  PendingCommand,
  RecentPoint,
  Role,
  SiteId,
  SiteProfile,
  TelemetryPayload,
} from "@/lib/domain/types";
import { todayWita, witaHour, witaMinutesOfDay } from "@/lib/format";
import { DeviceModel, SITE_SCENARIOS, SITE_START_TANK } from "@/simulator/device-model";
import { serverEnv } from "./env";
import { mirrorDoc, mirrorLiveState } from "./firebase/firebase-service";
import { MqttBridge } from "./mqtt/mqtt-subscriber";
import { conditionKey, evaluateConditions } from "./rule-engine/alert-rules";
import { checkCommand, type AuthorizedCheck, type CommandRequest } from "./rule-engine/safety-lock";
import { MemoryStore } from "./store/memory-store";
import { seedHourlyToday } from "./store/seed";

const TICK_MS = 5_000;
/** Device considered healthy if it reported within 4 telemetry intervals. */
const ONLINE_WITHIN_S = 20;
/** Beyond this the ESP32 is assumed to be running alone on its stored rules. */
const DEGRADED_WITHIN_S = 120;
/** PRD: disconnect longer than 15 minutes is a critical alert. */
const OFFLINE_ALERT_AFTER_S = 15 * 60;
const WEAK_RSSI_DBM = -85;
/** Telemetry from the HTTP simulator overrides the in-process mock for this long. */
const EXTERNAL_HOLD_MS = 30_000;
const RECENT_EVERY_MS = 30_000;
const RECENT_CAP = 120; // one hour at 30 s
const AGG_BUCKET_MS = 15 * 60_000;

interface DayAccumulator {
  day: string;
  bedLiters: Record<string, number>;
  bedSoilSum: Record<string, number>;
  bedSoilN: Record<string, number>;
  slotsRan: Set<string>;
  phSum: number;
  ntuSum: number;
  n: number;
}

interface SiteRuntime {
  site: SiteProfile;
  beds: Bed[];
  config: ControlConfig;
  telemetry: TelemetryPayload | null;
  lastSeenAt: number | null;
  lwtOnline: boolean | null;
  pending: PendingCommand | null;
  lastCommand: CommandPayload | null;
  recent: RecentPoint[];
  lastRecentAt: number;
  hourly: number[];
  lastFlowToday: number | null;
  lastVia: DataSource | null;
  day: DayAccumulator;
  agg: { start: number; n: number; level: number; soil: number; flowL: number; temp: number; ntu: number };
  mock: { model: DeviceModel; linkUp: boolean } | null;
  externalUntil: number;
  lastEmit: number;
}

type Listener = (snap: LiveSnapshot) => void;

function newDay(day: string): DayAccumulator {
  return { day, bedLiters: {}, bedSoilSum: {}, bedSoilN: {}, slotsRan: new Set(), phSum: 0, ntuSum: 0, n: 0 };
}

export class DeviceHub {
  readonly store: MemoryStore;
  private readonly sites = new Map<SiteId, SiteRuntime>();
  private readonly emitter = new EventEmitter();
  private mqtt: MqttBridge | null = null;
  private brokerState: "connected" | "reconnecting" | "offline" | "n/a" = "n/a";
  private source: DataSource = "MOCK";

  constructor() {
    const env = serverEnv();
    this.store = new MemoryStore(env.seedDemoData);
    this.emitter.setMaxListeners(200);
    const now = new Date();
    for (const id of SITE_IDS) {
      const beds = bedsForSite(id);
      this.sites.set(id, {
        site: SITES[id],
        beds,
        config: structuredClone(DEFAULT_CONFIG),
        telemetry: null,
        lastSeenAt: null,
        lwtOnline: null,
        pending: null,
        lastCommand: null,
        recent: [],
        lastRecentAt: 0,
        hourly: Array.from({ length: 24 }, () => 0),
        lastFlowToday: null,
        lastVia: null,
        day: newDay(todayWita(now)),
        agg: { start: now.getTime(), n: 0, level: 0, soil: 0, flowL: 0, temp: 0, ntu: 0 },
        mock: null,
        externalUntil: 0,
        lastEmit: 0,
      });
    }
  }

  start() {
    const env = serverEnv();
    const useMqtt = env.dataSource === "mqtt" || (env.dataSource === "auto" && env.mqtt !== null);

    if (useMqtt && env.mqtt) {
      this.source = "MQTT";
      this.mqtt = new MqttBridge(env.mqtt, {
        onTelemetry: (t) => this.ingest(t, "MQTT"),
        onDeviceStatus: (site, online) => {
          const rt = this.sites.get(site as SiteId);
          if (!rt) return;
          rt.lwtOnline = online;
          this.emit(rt);
        },
        onBrokerState: (s) => {
          this.brokerState = s;
        },
      });
      void this.mqtt.start();
    } else {
      if (env.dataSource === "mqtt") {
        console.warn("[hub] DATA_SOURCE=mqtt but HIVEMQ_* is incomplete. Falling back to mock mode.");
      }
      this.source = "MOCK";
      this.startMock();
    }

    setInterval(() => this.watchdog(), TICK_MS).unref?.();
    console.info(`[hub] data source: ${this.source}`);
  }

  // ---------- mock device (no broker configured) ----------

  private startMock() {
    const now = new Date();
    for (const rt of this.sites.values()) {
      const model = new DeviceModel({
        site: rt.site,
        beds: rt.beds,
        config: rt.config,
        scenarios: SITE_SCENARIOS[rt.site.id] ?? ["normal"],
        initialTankPct: SITE_START_TANK[rt.site.id],
      });
      if (this.store.demoData) {
        rt.hourly = seedHourlyToday(witaHour(now), rt.site.id);
        model.setFlowToday(rt.hourly.reduce((a, b) => a + b, 0));
      }
      rt.mock = { model, linkUp: true };
    }
    const tick = () => {
      const now = new Date();
      for (const rt of this.sites.values()) {
        if (!rt.mock) continue;
        rt.mock.model.step(TICK_MS / 1000, now);
        const linkUp = this.mockLinkUp(rt.site.id, now);
        if (linkUp && !rt.mock.linkUp && rt.pending?.delivery === "QUEUED" && rt.lastCommand) {
          // Device back online: it picks up the retained command, like real MQTT.
          rt.mock.model.applyCommand(rt.lastCommand);
          rt.pending = { ...rt.pending, delivery: "SENT" };
        }
        rt.mock.linkUp = linkUp;
        rt.mock.model.setLinkedToCloud(linkUp);
        const externalActive = Date.now() < rt.externalUntil;
        if (linkUp && !externalActive) this.ingest(rt.mock.model.telemetry(now), "MOCK");
      }
    };
    tick();
    setInterval(tick, TICK_MS).unref?.();
  }

  /** RT 09 sits in a weak-signal area: the mock drops its uplink 150 s out of every 8 minutes,
   *  starting 5.5 minutes after boot so a fresh start shows data first. */
  private mockLinkUp(siteId: SiteId, now: Date): boolean {
    if (siteId !== "rt09") return true;
    return Math.floor((now.getTime() - this.startedAt) / 1000) % 480 < 330;
  }
  private readonly startedAt = Date.now();

  // ---------- ingest ----------

  ingest(t: TelemetryPayload, via: DataSource) {
    const rt = this.sites.get(t.siteId);
    if (!rt) return;
    const nowMs = Date.now();
    const now = new Date(nowMs);
    if (via === "HTTP_SIMULATOR") rt.externalUntil = nowMs + EXTERNAL_HOLD_MS;

    this.rollDay(rt, now);

    // Hourly litres from the device's own daily counter. Using the counter delta
    // (not flow x time) survives missed frames: the litres are never lost, only late.
    // A different sender (mock vs. external simulator vs. real device) has its own
    // counter; re-baseline instead of reading the jump between them as litres pumped.
    if (rt.lastVia !== via) {
      rt.lastVia = via;
      rt.lastFlowToday = null;
    }
    const prev = rt.lastFlowToday;
    let delta = prev === null ? 0 : t.sensors.flowTodayL - prev;
    if (delta < 0) delta = t.sensors.flowTodayL; // device counter reset at midnight
    rt.lastFlowToday = t.sensors.flowTodayL;
    if (delta > 0) {
      rt.hourly[witaHour(now)] += delta;
      const open = t.actuator.openValves.length ? t.actuator.openValves : rt.beds.map((b) => b.id);
      for (const id of open) rt.day.bedLiters[id] = (rt.day.bedLiters[id] ?? 0) + delta / open.length;
      const minute = witaMinutesOfDay(now);
      for (const slot of rt.config.schedule) {
        const [h, m] = slot.time.split(":").map(Number);
        if (slot.enabled && minute >= h * 60 + m && minute < h * 60 + m + slot.durationMin) rt.day.slotsRan.add(slot.id);
      }
    }
    for (const r of t.sensors.soil) {
      rt.day.bedSoilSum[r.bedId] = (rt.day.bedSoilSum[r.bedId] ?? 0) + r.moisturePct;
      rt.day.bedSoilN[r.bedId] = (rt.day.bedSoilN[r.bedId] ?? 0) + 1;
    }
    rt.day.phSum += t.sensors.waterPh;
    rt.day.ntuSum += t.sensors.turbidityNtu;
    rt.day.n += 1;

    rt.telemetry = t;
    rt.lastSeenAt = nowMs;
    rt.lwtOnline = true;

    const soilAvg = t.sensors.soil.length
      ? t.sensors.soil.reduce((s, r) => s + r.moisturePct, 0) / t.sensors.soil.length
      : 0;
    if (nowMs - rt.lastRecentAt >= RECENT_EVERY_MS || rt.recent.length === 0) {
      rt.recent.push({ t: now.toISOString(), waterLevelPct: t.sensors.waterLevelPct, soilAvgPct: soilAvg, flowRateLpm: t.sensors.flowRateLpm });
      if (rt.recent.length > RECENT_CAP) rt.recent.shift();
      rt.lastRecentAt = nowMs;
    }
    this.aggregate(rt, t, soilAvg, delta, nowMs);

    // Pending command is confirmed once the device reports the requested state.
    // A locked pump counts as confirmed: the device received it and refused safely.
    const p = rt.pending;
    if (p && t.actuator.mode === p.mode && (p.mode === "AUTO" || t.actuator.pumpState === p.pumpState || t.actuator.safetyLocked)) {
      rt.pending = null;
    }

    this.reconcileAlerts(rt, evaluateConditions(t, rt.config, rt.beds), nowMs);
    this.emit(rt);
  }

  private aggregate(rt: SiteRuntime, t: TelemetryPayload, soilAvg: number, litres: number, nowMs: number) {
    const a = rt.agg;
    a.n += 1;
    a.level += t.sensors.waterLevelPct;
    a.soil += soilAvg;
    a.flowL += Math.max(0, litres);
    a.temp += t.sensors.airTempC;
    a.ntu += t.sensors.turbidityNtu;
    if (nowMs - a.start < AGG_BUCKET_MS) return;
    const bucket = {
      siteId: rt.site.id,
      bucketStart: new Date(a.start).toISOString(),
      samples: a.n,
      waterLevelPctAvg: a.level / a.n,
      soilAvgPct: a.soil / a.n,
      flowLiters: a.flowL,
      airTempCAvg: a.temp / a.n,
      turbidityNtuAvg: a.ntu / a.n,
    };
    this.store.pushTelemetryAggregate(bucket);
    mirrorDoc("telemetry_history", `${rt.site.id}-${a.start}`, bucket);
    rt.agg = { start: nowMs, n: 0, level: 0, soil: 0, flowL: 0, temp: 0, ntu: 0 };
  }

  /** At midnight WITA, turn the day's counters into daily_water_logs rows (KPI evidence). */
  private rollDay(rt: SiteRuntime, now: Date) {
    const today = todayWita(now);
    if (rt.day.day === today) return;
    const d = rt.day;
    if (d.n > 0) {
      const planned = rt.config.schedule.filter((s) => s.enabled).length;
      for (const bed of rt.beds) {
        const log: DailyWaterLog = {
          id: `${rt.site.id}-${d.day}-${bed.id}`,
          siteId: rt.site.id,
          date: d.day,
          phase: d.day >= rt.site.installedOn ? "PASCA" : "AWAL",
          bedId: bed.id,
          areaM2: bed.areaM2,
          liters: Math.round(d.bedLiters[bed.id] ?? 0),
          cyclesPlanned: planned,
          cyclesActual: Math.min(planned, d.slotsRan.size),
          manualMinutes: 0,
          soilMoistureAvgPct: Math.round((d.bedSoilSum[bed.id] ?? 0) / Math.max(1, d.bedSoilN[bed.id] ?? 0)),
          rained: false,
          waterPh: Math.round((d.phSum / d.n) * 100) / 100,
          turbidityNtu: Math.round((d.ntuSum / d.n) * 10) / 10,
          disruption: "",
          action: "",
        };
        this.store.waterLogs = this.store.waterLogs.filter((l) => l.id !== log.id);
        this.store.waterLogs.push(log);
        mirrorDoc("daily_water_logs", log.id, log);
      }
    }
    rt.day = newDay(today);
    rt.hourly = Array.from({ length: 24 }, () => 0);
  }

  private reconcileAlerts(rt: SiteRuntime, conditions: ReturnType<typeof evaluateConditions>, nowMs: number) {
    const open = this.store.alerts.filter((a) => a.siteId === rt.site.id && !a.resolvedAt && a.type !== "DEVICE_OFFLINE");
    const active = new Map(conditions.map((c) => [conditionKey(c), c]));

    for (const alert of open) {
      const c = active.get(conditionKey(alert));
      const nextActive = Boolean(c);
      if (alert.conditionActive !== nextActive || (c && c.detail !== alert.detail)) {
        alert.conditionActive = nextActive;
        if (c) alert.detail = c.detail;
        mirrorDoc("alerts", alert.id, alert);
      }
      active.delete(conditionKey(alert));
    }
    for (const c of active.values()) this.openAlert(rt.site.id, c.type, c.detail, nowMs, c.bedId);
  }

  private openAlert(siteId: SiteId, type: Alert["type"], detail: string, nowMs: number, bedId?: string) {
    const copy = ALERT_COPY[type];
    const alert: Alert = {
      id: `${siteId}-${type}-${bedId ?? "x"}-${nowMs.toString(36)}`,
      siteId,
      type,
      severity: copy.severity,
      title: copy.title,
      detail,
      bedId,
      openedAt: new Date(nowMs).toISOString(),
      conditionActive: true,
    };
    this.store.alerts.unshift(alert);
    mirrorDoc("alerts", alert.id, alert);
  }

  private watchdog() {
    const nowMs = Date.now();
    for (const rt of this.sites.values()) {
      const silence = rt.lastSeenAt === null ? null : (nowMs - rt.lastSeenAt) / 1000;
      const offlineLong = silence !== null && silence > OFFLINE_ALERT_AFTER_S;
      const existing = this.store.alerts.find((a) => a.siteId === rt.site.id && a.type === "DEVICE_OFFLINE" && !a.resolvedAt);
      if (offlineLong && !existing) {
        this.openAlert(rt.site.id, "DEVICE_OFFLINE", `Data terakhir ${Math.round(silence! / 60)} menit lalu.`, nowMs);
      } else if (existing && existing.conditionActive !== offlineLong) {
        existing.conditionActive = offlineLong;
        mirrorDoc("alerts", existing.id, existing);
      }
      // Keep "last seen X ago" moving on screens even while the device is silent.
      if (nowMs - rt.lastEmit >= TICK_MS) this.emit(rt);
    }
  }

  // ---------- commands ----------

  sendCommand(siteId: SiteId, req: CommandRequest, role: Role): AuthorizedCheck & { pending?: PendingCommand } {
    const rt = this.mustGet(siteId);
    const check = checkCommand(req, rt.config, rt.telemetry, role);
    if (!check.ok) return check;

    const cmd: CommandPayload = {
      schema: "toga.command.v1",
      commandId: `cmd-${Date.now().toString(36)}`,
      issuedAt: new Date().toISOString(),
      mode: req.mode,
      pumpState: req.mode === "MANUAL" ? req.pumpState : "OFF",
      config: structuredClone(req.config),
    };
    rt.config = structuredClone(req.config);
    rt.lastCommand = cmd;

    let delivered = false;
    if (this.mqtt) delivered = this.mqtt.publishCommand(siteId, cmd);
    if (rt.mock) {
      if (rt.mock.linkUp) {
        rt.mock.model.applyCommand(cmd);
        delivered = true;
      }
    }
    if (Date.now() < rt.externalUntil) delivered = true; // HTTP simulator polls the outbox

    rt.pending = {
      commandId: cmd.commandId,
      issuedAt: cmd.issuedAt,
      mode: cmd.mode,
      pumpState: cmd.pumpState,
      delivery: delivered ? "SENT" : "QUEUED",
    };
    mirrorDoc("commands", cmd.commandId, { siteId, ...cmd, role });
    this.emit(rt);
    return { ok: true, pending: rt.pending };
  }

  /** Latest command for the HTTP simulator, which cannot subscribe to MQTT. */
  outbox(siteId: SiteId): CommandPayload | null {
    return this.mustGet(siteId).lastCommand;
  }

  /** Simulation hook: when a kader logs a filter clean, the mock filter actually gets cleaner. */
  simulateFilterCleaned(siteId: SiteId) {
    this.sites.get(siteId)?.mock?.model.cleanFilter();
  }

  // ---------- reads ----------

  private mustGet(siteId: SiteId): SiteRuntime {
    const rt = this.sites.get(siteId);
    if (!rt) throw new Error(`unknown site ${siteId}`);
    return rt;
  }

  private deviceStatus(rt: SiteRuntime, nowMs: number): { status: ConnectionStatus; silenceSec: number | null } {
    if (rt.lastSeenAt === null) return { status: "OFFLINE", silenceSec: null };
    const silenceSec = Math.max(0, (nowMs - rt.lastSeenAt) / 1000);
    if (rt.lwtOnline === false || silenceSec > DEGRADED_WITHIN_S) return { status: "OFFLINE", silenceSec };
    const weak = (rt.telemetry?.network.rssiDbm ?? 0) < WEAK_RSSI_DBM;
    if (silenceSec > ONLINE_WITHIN_S || weak) return { status: "DEGRADED", silenceSec };
    return { status: "ONLINE", silenceSec };
  }

  snapshot(siteId: SiteId): LiveSnapshot {
    const rt = this.mustGet(siteId);
    const nowMs = Date.now();
    const { status, silenceSec } = this.deviceStatus(rt, nowMs);
    const externalActive = nowMs < rt.externalUntil;
    return {
      site: rt.site,
      beds: rt.beds,
      telemetry: rt.telemetry,
      device: { status, lastSeenAt: rt.lastSeenAt ? new Date(rt.lastSeenAt).toISOString() : null, silenceSec },
      config: rt.config,
      pendingCommand: rt.pending,
      openAlerts: this.store.alerts.filter((a) => a.siteId === siteId && !a.resolvedAt),
      hourlyLiters: [...rt.hourly],
      recent: [...rt.recent],
      source: externalActive ? "HTTP_SIMULATOR" : this.source,
      demoData: this.store.demoData,
      serverTime: new Date(nowMs).toISOString(),
    };
  }

  meta() {
    return {
      source: this.source,
      brokerState: this.brokerState,
      demoData: this.store.demoData,
    };
  }

  subscribe(siteId: SiteId, listener: Listener): () => void {
    const evt = `snap:${siteId}`;
    this.emitter.on(evt, listener);
    return () => this.emitter.off(evt, listener);
  }

  private emit(rt: SiteRuntime) {
    rt.lastEmit = Date.now();
    const snap = this.snapshot(rt.site.id);
    this.emitter.emit(`snap:${rt.site.id}`, snap);
    mirrorLiveState(snap);
  }

  /** Re-broadcast after a log/alert change so open dashboards update at once. */
  touch(siteId: SiteId) {
    this.emit(this.mustGet(siteId));
  }
}

declare global {
  var __togaHub: DeviceHub | undefined;
}

/** One hub per server process. Kept on globalThis so dev hot-reload does not
 *  start a second set of timers and MQTT connections. */
export function getHub(): DeviceHub {
  if (!globalThis.__togaHub) {
    const hub = new DeviceHub();
    globalThis.__togaHub = hub;
    hub.start();
  }
  return globalThis.__togaHub;
}
