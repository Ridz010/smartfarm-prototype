import "server-only";
import type { MqttClient } from "mqtt";
import { parseTelemetry } from "@/lib/domain/telemetry-guard";
import type { CommandPayload, SiteId, TelemetryPayload } from "@/lib/domain/types";
import { topics, siteFromTopic } from "./topics";

export interface MqttHandlers {
  onTelemetry: (t: TelemetryPayload) => void;
  onDeviceStatus: (siteId: string, online: boolean) => void;
  onBrokerState: (state: "connected" | "reconnecting" | "offline") => void;
}

/**
 * HiveMQ Cloud bridge (MQTT over WSS/TLS).
 * Reconnection uses exponential backoff (2 s doubling to 60 s): the garden's
 * uplink often drops for minutes, and a fixed 1 s retry would hammer the broker.
 */
export class MqttBridge {
  private client: MqttClient | null = null;
  private backoffMs = 2_000;

  constructor(
    private readonly cfg: { url: string; username: string; password: string },
    private readonly handlers: MqttHandlers,
  ) {}

  async start() {
    const mqtt = await import("mqtt");
    const client = mqtt.connect(this.cfg.url, {
      username: this.cfg.username,
      password: this.cfg.password,
      clientId: `toga-backend-${Math.random().toString(16).slice(2, 10)}`,
      reconnectPeriod: this.backoffMs,
      connectTimeout: 15_000,
      clean: true,
      protocolVersion: 5,
    });
    this.client = client;

    client.on("connect", () => {
      this.backoffMs = 2_000;
      client.options.reconnectPeriod = this.backoffMs;
      this.handlers.onBrokerState("connected");
      client.subscribe([topics.telemetry("+"), topics.status("+")], { qos: 0 }, (err) => {
        if (err) console.error("[mqtt] subscribe failed:", err.message);
      });
      console.info("[mqtt] connected to", new URL(this.cfg.url).host);
    });

    client.on("reconnect", () => {
      this.handlers.onBrokerState("reconnecting");
      this.backoffMs = Math.min(60_000, this.backoffMs * 2);
      client.options.reconnectPeriod = this.backoffMs;
    });
    client.on("offline", () => this.handlers.onBrokerState("offline"));
    client.on("error", (err) => console.error("[mqtt] error:", err.message));

    client.on("message", (topic, buf) => {
      const site = siteFromTopic(topic);
      if (!site) return;
      if (topic.endsWith("/status")) {
        this.handlers.onDeviceStatus(site, buf.toString() === "online");
        return;
      }
      let json: unknown;
      try {
        json = JSON.parse(buf.toString());
      } catch {
        console.warn("[mqtt] non-JSON telemetry on", topic);
        return;
      }
      const t = parseTelemetry(json);
      if (t) this.handlers.onTelemetry(t);
      else console.warn("[mqtt] rejected malformed telemetry on", topic);
    });
  }

  /** Returns false when the broker is unreachable; the hub then marks the command QUEUED.
   *  mqtt.js buffers it and the retained flag guarantees the device gets it later. */
  publishCommand(siteId: SiteId, cmd: CommandPayload): boolean {
    if (!this.client) return false;
    this.client.publish(topics.command(siteId), JSON.stringify(cmd), { qos: 1, retain: true });
    return this.client.connected;
  }
}
