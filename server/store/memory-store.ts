import "server-only";
import type {
  Alert,
  BedCareLog,
  DailyWaterLog,
  FilterMaintenanceLog,
  HarvestLog,
  SiteId,
} from "@/lib/domain/types";
import { SITE_IDS } from "@/lib/domain/sites";
import { todayWita } from "@/lib/format";
import {
  seedCareLogs,
  seedFilterLogs,
  seedHarvestLogs,
  seedResolvedAlerts,
  seedWaterLogs,
} from "./seed";

/**
 * In-memory store: the read model for the prototype. When Firebase is configured
 * every write is mirrored to Firestore (see firebase-service.ts); reads stay here
 * so the dashboard keeps working when the garden's uplink or Firebase is down.
 */

export interface TelemetryAggregate {
  siteId: SiteId;
  bucketStart: string;
  samples: number;
  waterLevelPctAvg: number;
  soilAvgPct: number;
  flowLiters: number;
  airTempCAvg: number;
  turbidityNtuAvg: number;
}

export class MemoryStore {
  waterLogs: DailyWaterLog[] = [];
  filterLogs: FilterMaintenanceLog[] = [];
  careLogs: BedCareLog[] = [];
  harvestLogs: HarvestLog[] = [];
  alerts: Alert[] = [];
  telemetryHistory: TelemetryAggregate[] = [];
  readonly demoData: boolean;

  constructor(seedDemo: boolean) {
    this.demoData = seedDemo;
    if (!seedDemo) return;
    const today = todayWita();
    for (const id of SITE_IDS) {
      this.waterLogs.push(...seedWaterLogs(id, today));
      this.filterLogs.push(...seedFilterLogs(id));
      this.careLogs.push(...seedCareLogs(id));
      this.harvestLogs.push(...seedHarvestLogs(id));
      this.alerts.push(...seedResolvedAlerts(id));
    }
  }

  bySite<T extends { siteId: SiteId }>(rows: T[], siteId: SiteId): T[] {
    return rows.filter((r) => r.siteId === siteId);
  }

  pushTelemetryAggregate(agg: TelemetryAggregate) {
    this.telemetryHistory.push(agg);
    // Keep 7 days of 15-minute buckets per site in memory; Firestore keeps the rest.
    const cap = 7 * 96 * SITE_IDS.length;
    if (this.telemetryHistory.length > cap) this.telemetryHistory.splice(0, this.telemetryHistory.length - cap);
  }
}
