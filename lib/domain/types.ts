/**
 * Shared data contracts. These are imported by the dashboard, the backend
 * (route handlers + MQTT), and the ESP32 simulator, so the three never drift.
 */

export type SiteId = "rt03" | "rt09";

/** Plant groups share one moisture band. Rhizomes rot when soil stays saturated,
 *  succulents need a much drier band, so thresholds are set per group, not per site. */
export type PlantGroup = "rimpang" | "herbal" | "bunga" | "sukulen";

export type OperatingMode = "AUTO" | "MANUAL";
export type PumpState = "ON" | "OFF";
export type PowerStatus = "OK" | "VOLTAGE_DROP" | "FAULT";
export type LockReason = "TANK_LOW" | "POWER_FAULT" | null;
/** CLOUD: command from dashboard applied. LOCAL: ESP32 running on its stored NVS rules. */
export type ControlSource = "CLOUD" | "LOCAL";

export interface BedSoilReading {
  bedId: string;
  moisturePct: number;
}

/** MQTT payload published by the ESP32 on `ouroboros/toga/{siteId}/telemetry`. */
export interface TelemetryPayload {
  schema: "toga.telemetry.v1";
  deviceId: string;
  siteId: SiteId;
  seq: number;
  timestamp: string; // ISO-8601, device clock (NTP-synced)
  power: { status: PowerStatus; voltageV: number };
  network: { rssiDbm: number };
  sensors: {
    soil: BedSoilReading[];
    waterLevelPct: number;
    waterVolumeL: number;
    flowRateLpm: number;
    flowTodayL: number;
    airTempC: number;
    airHumidityPct: number;
    waterPh: number;
    turbidityNtu: number;
  };
  actuator: {
    mode: OperatingMode;
    pumpState: PumpState;
    safetyLocked: boolean;
    lockReason: LockReason;
    openValves: string[];
    controlSource: ControlSource;
  };
}

export interface GroupThreshold {
  minPct: number;
  maxPct: number;
}

export interface ScheduleSlot {
  id: string;
  time: string; // "HH:MM" local time (WITA)
  durationMin: number;
  enabled: boolean;
}

export interface ControlConfig {
  tankMinSafePct: number;
  groups: Record<PlantGroup, GroupThreshold>;
  schedule: ScheduleSlot[];
}

/** MQTT payload sent to the ESP32 on `ouroboros/toga/{siteId}/command` (retained). */
export interface CommandPayload {
  schema: "toga.command.v1";
  commandId: string;
  issuedAt: string;
  mode: OperatingMode;
  /** Only honoured in MANUAL mode. The device re-checks the interlock itself. */
  pumpState: PumpState;
  config: ControlConfig;
}

export type ConnectionStatus = "ONLINE" | "DEGRADED" | "OFFLINE";

export interface SiteProfile {
  id: SiteId;
  name: string;
  shortName: string;
  role: string;
  areaM2: number;
  plotWidthM: number;
  plotLengthM: number;
  tankCapacityL: number;
  deviceId: string;
  /** Date the IoT irrigation went live. Splits the 14-day baseline from the 14-day evaluation. */
  installedOn: string;
}

export interface Bed {
  id: string;
  siteId: SiteId;
  name: string;
  plants: string[];
  group: PlantGroup;
  areaM2: number;
  /** Position on the plot map, metres from the north-west corner. */
  layout: { x: number; y: number; w: number; h: number };
  plantedOn: string;
  hasProbe: boolean;
}

export type AlertSeverity = "KRITIS" | "PERINGATAN";
export type AlertType =
  | "TANK_LOW"
  | "DEVICE_OFFLINE"
  | "POWER_FAULT"
  | "POWER_DROP"
  | "WATER_TURBID"
  | "WATER_PH"
  | "SOIL_DRY"
  | "SOIL_WET";

export interface Alert {
  id: string;
  siteId: SiteId;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  detail: string;
  bedId?: string;
  openedAt: string;
  /** False once the sensor reading is back in range, even if no one has closed the alert yet. */
  conditionActive: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
  resolutionNote?: string;
}

export type Phase = "AWAL" | "PASCA";

/** One row per bed per day: the evidence for the PPK Ormawa efficiency KPI. */
export interface DailyWaterLog {
  id: string;
  siteId: SiteId;
  date: string; // YYYY-MM-DD
  phase: Phase;
  bedId: string;
  areaM2: number;
  liters: number;
  cyclesPlanned: number;
  cyclesActual: number;
  manualMinutes: number;
  soilMoistureAvgPct: number;
  rained: boolean;
  waterPh: number;
  turbidityNtu: number;
  disruption: string;
  action: string;
}

export interface FilterMaintenanceLog {
  id: string;
  siteId: SiteId;
  date: string;
  kind: "BERSIHKAN_SARINGAN" | "GANTI_MEDIA" | "KURAS_TANDON" | "CEK_INTAKE";
  turbidityBeforeNtu: number | null;
  turbidityAfterNtu: number | null;
  by: string;
  note: string;
}

export type CareKind = "SIRAM_MANUAL" | "PUPUK" | "PENYIANGAN" | "HAMA" | "PANGKAS" | "LAINNYA";

export interface BedCareLog {
  id: string;
  siteId: SiteId;
  bedId: string;
  date: string;
  kind: CareKind;
  note: string;
  by: string;
}

export interface HarvestLog {
  id: string;
  siteId: SiteId;
  bedId: string;
  date: string;
  plant: string;
  part: "RIMPANG" | "DAUN" | "BUNGA" | "BATANG" | "LAINNYA";
  weightKg: number;
  quality: "BAIK" | "CUKUP" | "KURANG";
  note: string;
  by: string;
}

export interface DeviceState {
  status: ConnectionStatus;
  lastSeenAt: string | null;
  /** Seconds since lastSeenAt, computed on the server when the snapshot was built. */
  silenceSec: number | null;
}

export interface PendingCommand {
  commandId: string;
  issuedAt: string;
  mode: OperatingMode;
  pumpState: PumpState;
  delivery: "SENT" | "QUEUED";
}

export type DataSource = "MQTT" | "MOCK" | "HTTP_SIMULATOR";

/** Everything the dashboard needs for one site, pushed over SSE. */
export interface LiveSnapshot {
  site: SiteProfile;
  beds: Bed[];
  telemetry: TelemetryPayload | null;
  device: DeviceState;
  config: ControlConfig;
  pendingCommand: PendingCommand | null;
  openAlerts: Alert[];
  /** Litres pumped per hour today (index 0 = 00:00). */
  hourlyLiters: number[];
  /** Short rolling history for sparklines. */
  recent: RecentPoint[];
  source: DataSource;
  /** True while the store holds generated sample logs; the UI must label them. */
  demoData: boolean;
  serverTime: string;
}

export interface RecentPoint {
  t: string;
  waterLevelPct: number;
  soilAvgPct: number;
  flowRateLpm: number;
}

export type Role = "KADER" | "TEKNIS" | "PENGAMAT";
