import type { SiteId } from "@/lib/domain/types";

/** Topic layout shared by backend, firmware and simulator. */
export const TOPIC_ROOT = "ouroboros/toga";

export const topics = {
  /** ESP32 -> cloud, every 5 s (QoS 0, not retained: stale frames are worthless). */
  telemetry: (siteId: SiteId | "+") => `${TOPIC_ROOT}/${siteId}/telemetry`,
  /** Cloud -> ESP32 (QoS 1, retained): a device that reconnects gets the latest config at once. */
  command: (siteId: SiteId) => `${TOPIC_ROOT}/${siteId}/command`,
  /** ESP32 LWT: broker publishes "offline" when the device drops without saying goodbye. */
  status: (siteId: SiteId | "+") => `${TOPIC_ROOT}/${siteId}/status`,
};

export function siteFromTopic(topic: string): string | null {
  const parts = topic.split("/");
  return parts.length === 4 && `${parts[0]}/${parts[1]}` === TOPIC_ROOT ? parts[2] : null;
}
