/**
 * ESP32 simulator: behaves like the field controller so the system can be
 * tested without hardware.
 *
 *   npm run simulate                       # all sites, every 5 s
 *   npm run simulate -- --site rt09 --scenario kemarau,keruh --interval 2
 *
 * Transport is picked automatically:
 *  - HIVEMQ_URL/USERNAME/PASSWORD set -> real MQTT over WSS (telemetry, retained
 *    command subscription, LWT "offline" status), exactly like the firmware.
 *  - otherwise -> HTTP POST to the dashboard's /api/ingest; the response carries
 *    the latest command, standing in for the retained MQTT topic.
 */
import { parseArgs } from "node:util";
import type { MqttClient } from "mqtt";
import { bedsForSite, DEFAULT_CONFIG, SITE_IDS, SITES } from "../lib/domain/sites";
import type { CommandPayload, SiteId } from "../lib/domain/types";
import { DeviceModel, SITE_SCENARIOS, SITE_START_TANK, type Scenario } from "./device-model";

const SCENARIOS: Scenario[] = ["normal", "kemarau", "keruh", "listrik", "sinyal"];

const { values } = parseArgs({
  options: {
    site: { type: "string", default: "all" },
    scenario: { type: "string" },
    interval: { type: "string", default: "5" },
    target: { type: "string", default: process.env.SIMULATOR_TARGET ?? "http://localhost:3000" },
    help: { type: "boolean", short: "h", default: false },
  },
});

if (values.help) {
  console.log(`Opsi:
  --site rt03|rt09|all     titik lokasi (default all)
  --scenario a,b           ${SCENARIOS.join(", ")}
  --interval detik         jeda telemetri (default 5)
  --target URL             alamat dasbor untuk mode HTTP (default http://localhost:3000)`);
  process.exit(0);
}

const sites: SiteId[] = values.site === "all" ? SITE_IDS : SITE_IDS.filter((s) => s === values.site);
if (sites.length === 0) {
  console.error(`Titik lokasi tidak dikenal: ${values.site}`);
  process.exit(1);
}
const intervalMs = Math.max(1, Number(values.interval)) * 1000;
const forced = values.scenario?.split(",").filter((s): s is Scenario => SCENARIOS.includes(s as Scenario));

const devices = new Map<SiteId, { model: DeviceModel; lastCommandId: string | null }>();
for (const id of sites) {
  devices.set(id, {
    model: new DeviceModel({
      site: SITES[id],
      beds: bedsForSite(id),
      config: DEFAULT_CONFIG,
      scenarios: forced?.length ? forced : (SITE_SCENARIOS[id] ?? ["normal"]),
      initialTankPct: SITE_START_TANK[id],
    }),
    lastCommandId: null,
  });
}

function applyCommand(siteId: SiteId, cmd: CommandPayload | null) {
  const dev = devices.get(siteId);
  if (!dev || !cmd || cmd.commandId === dev.lastCommandId) return;
  dev.lastCommandId = cmd.commandId;
  dev.model.applyCommand(cmd);
  console.log(`[${siteId}] perintah ${cmd.commandId}: mode=${cmd.mode} pompa=${cmd.pumpState} batasTandon=${cmd.config.tankMinSafePct}%`);
}

function logLine(siteId: SiteId, t: ReturnType<DeviceModel["telemetry"]>) {
  const lock = t.actuator.safetyLocked ? ` TERKUNCI(${t.actuator.lockReason})` : "";
  console.log(
    `[${siteId}] #${t.seq} tandon=${t.sensors.waterLevelPct}% debit=${t.sensors.flowRateLpm}L/m ` +
      `tanah=${t.sensors.soil.map((s) => `${s.bedId}:${s.moisturePct}`).join(" ")} ` +
      `NTU=${t.sensors.turbidityNtu} V=${t.power.voltageV} ${t.actuator.mode}/${t.actuator.pumpState}${lock}`,
  );
}

async function runMqtt(url: string, username: string, password: string) {
  const mqtt = await import("mqtt");
  const clients: MqttClient[] = [];
  for (const siteId of sites) {
    const root = `ouroboros/toga/${siteId}`;
    const client = mqtt.connect(url, {
      username,
      password,
      clientId: `${SITES[siteId].deviceId}-sim-${Math.random().toString(16).slice(2, 6)}`,
      reconnectPeriod: 3000,
      // Last Will: the broker announces "offline" if this device vanishes.
      will: { topic: `${root}/status`, payload: Buffer.from("offline"), qos: 1, retain: true },
    });
    client.on("connect", () => {
      console.log(`[${siteId}] terhubung ke HiveMQ`);
      client.publish(`${root}/status`, "online", { qos: 1, retain: true });
      client.subscribe(`${root}/command`, { qos: 1 });
      devices.get(siteId)?.model.setLinkedToCloud(true);
    });
    client.on("offline", () => devices.get(siteId)?.model.setLinkedToCloud(false));
    client.on("error", (e) => console.error(`[${siteId}] MQTT error:`, e.message));
    client.on("message", (_topic, buf) => {
      try {
        applyCommand(siteId, JSON.parse(buf.toString()) as CommandPayload);
      } catch {
        console.warn(`[${siteId}] perintah tidak valid diabaikan`);
      }
    });
    clients.push(client);
  }

  setInterval(() => {
    const now = new Date();
    sites.forEach((siteId, i) => {
      const dev = devices.get(siteId)!;
      dev.model.step(intervalMs / 1000, now);
      const t = dev.model.telemetry(now);
      if (clients[i].connected) {
        clients[i].publish(`ouroboros/toga/${siteId}/telemetry`, JSON.stringify(t), { qos: 0 });
        logLine(siteId, t);
      } else {
        console.log(`[${siteId}] offline: tetap menyiram dengan aturan lokal`);
      }
    });
  }, intervalMs);

  const bye = () => {
    // Graceful shutdown says "offline" ourselves; a crash leaves it to the LWT.
    clients.forEach((c, i) => c.publish(`ouroboros/toga/${sites[i]}/status`, "offline", { qos: 1, retain: true }, () => c.end()));
    setTimeout(() => process.exit(0), 500);
  };
  process.on("SIGINT", bye);
}

async function runHttp(target: string) {
  const token = process.env.INGEST_TOKEN;
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let warned = false;

  setInterval(async () => {
    const now = new Date();
    for (const siteId of sites) {
      const dev = devices.get(siteId)!;
      dev.model.step(intervalMs / 1000, now);
      const t = dev.model.telemetry(now);
      try {
        const res = await fetch(`${target}/api/ingest`, { method: "POST", headers, body: JSON.stringify(t) });
        if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`);
        const body = (await res.json()) as { command: CommandPayload | null };
        dev.model.setLinkedToCloud(true);
        applyCommand(siteId, body.command);
        logLine(siteId, t);
        warned = false;
      } catch (err) {
        dev.model.setLinkedToCloud(false);
        if (!warned) console.warn(`Dasbor di ${target} belum bisa dihubungi (${(err as Error).message}). Alat tetap jalan lokal, mencoba lagi…`);
        warned = true;
      }
    }
  }, intervalMs);
}

const { HIVEMQ_URL, HIVEMQ_USERNAME, HIVEMQ_PASSWORD } = process.env;
if (HIVEMQ_URL && HIVEMQ_USERNAME && HIVEMQ_PASSWORD) {
  console.log(`Simulator ESP32: mode MQTT, ${sites.join(", ")}, tiap ${intervalMs / 1000} detik`);
  void runMqtt(HIVEMQ_URL, HIVEMQ_USERNAME, HIVEMQ_PASSWORD);
} else {
  console.log(`Simulator ESP32: mode HTTP ke ${values.target} (HiveMQ belum dikonfigurasi), ${sites.join(", ")}, tiap ${intervalMs / 1000} detik`);
  void runHttp(values.target!);
}
