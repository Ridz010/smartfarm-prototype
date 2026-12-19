/** Indonesian number/date formatting. Centralised so decimals use a comma everywhere. */

const nf = (digits: number) =>
  new Intl.NumberFormat("id-ID", { minimumFractionDigits: digits, maximumFractionDigits: digits });

const formatters = new Map<number, Intl.NumberFormat>();

export function fmt(value: number | null | undefined, digits = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "–";
  let f = formatters.get(digits);
  if (!f) {
    f = nf(digits);
    formatters.set(digits, f);
  }
  return f.format(value);
}

/** Dates are stored as YYYY-MM-DD in WITA. Parsing them at noon UTC avoids a timezone shifting the day. */
export function fmtDate(isoDate: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  const d = new Date(isoDate.length === 10 ? `${isoDate}T12:00:00Z` : isoDate);
  return new Intl.DateTimeFormat("id-ID", { timeZone: "Asia/Makassar", ...opts }).format(d);
}

export function fmtTime(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function fmtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Makassar",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** "baru saja", "40 detik lalu", "3 menit lalu", "2 jam lalu". */
export function fmtAgo(seconds: number): string {
  if (seconds < 10) return "baru saja";
  if (seconds < 60) return `${Math.floor(seconds)} detik lalu`;
  const m = Math.floor(seconds / 60);
  if (m < 60) return `${m} menit lalu`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} jam lalu`;
  return `${Math.floor(h / 24)} hari lalu`;
}

/** Today's date as YYYY-MM-DD in WITA (the gardens are in Kutai Kartanegara). */
export function todayWita(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Makassar" }).format(now);
}

export function witaHour(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Makassar", hour: "2-digit", hour12: false }).format(now),
  ) % 24;
}

export function witaMinutesOfDay(now: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Makassar",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === "hour")?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  return h * 60 + m;
}
