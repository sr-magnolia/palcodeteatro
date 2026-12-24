/**
 * Pure helpers for tours and performances (no database, no I/O).
 */
import { HttpError } from "@/lib/api";

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/** Milliseconds that `timeZone` is ahead of UTC at the instant `ts` (negative west of Greenwich). */
function zoneOffsetMs(ts: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(new Date(ts));
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const wallAsUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return wallAsUtc - (ts - (((ts % 1000) + 1000) % 1000));
}

const LOCAL_DATETIME = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?$/;
const HAS_OFFSET = /(Z|[+-]\d{2}:\d{2})$/i;

/** Converts a wall-clock time ("2026-03-14T20:00") in `timeZone` to the UTC instant it denotes. */
export function zonedLocalToUtc(local: string, timeZone: string): Date | null {
  const m = LOCAL_DATETIME.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi, s] = [m[1], m[2], m[3], m[4], m[5], m[6] ?? "0"].map(Number);
  const wall = Date.UTC(y, mo - 1, d, h, mi, s);
  const check = new Date(wall);
  // Rejects impossible dates such as 2026-02-31 or 25:00.
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() !== mo - 1 ||
    check.getUTCDate() !== d ||
    check.getUTCHours() !== h ||
    check.getUTCMinutes() !== mi
  ) {
    return null;
  }
  // Two passes handle instants near a daylight-saving change.
  let utc = wall - zoneOffsetMs(wall, timeZone);
  utc = wall - zoneOffsetMs(utc, timeZone);
  return new Date(utc);
}

/**
 * Reads a performance start. A value with an explicit offset ("...Z", "...-06:00") is
 * absolute. A bare wall-clock value is interpreted in the theater's time zone.
 */
export function parseStartsAt(value: string, theaterTimeZone: string | null): Date {
  if (HAS_OFFSET.test(value)) {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  } else if (LOCAL_DATETIME.test(value)) {
    if (!theaterTimeZone) {
      throw new HttpError(
        400,
        `"starts_at" has no UTC offset and the theater has no time zone. Send an offset such as "-06:00" or set the theater's "timezone".`,
      );
    }
    const d = zonedLocalToUtc(value, theaterTimeZone);
    if (d) return d;
  }
  throw new HttpError(400, `"starts_at" must be an ISO 8601 date and time, e.g. "2026-03-14T20:00".`);
}

/** True when the two closed date ranges share at least one day. Open ends count as unbounded. */
export function rangesOverlap(
  aStart: Date | null,
  aEnd: Date | null,
  bStart: Date | null,
  bEnd: Date | null,
): boolean {
  const startsBeforeBEnds = !aStart || !bEnd || aStart <= bEnd;
  const bStartsBeforeAEnds = !bStart || !aEnd || bStart <= aEnd;
  return startsBeforeBEnds && bStartsBeforeAEnds;
}

export type Ticketing = {
  price_min: number | null;
  price_max: number | null;
  currency: string | null;
};

/** Prices need a currency, and the range must be ordered. */
export function assertTicketing({ price_min, price_max, currency }: Ticketing) {
  if ((price_min !== null || price_max !== null) && !currency) {
    throw new HttpError(400, `"currency" is required when a price is set.`);
  }
  if (price_min !== null && price_max !== null && price_max < price_min) {
    throw new HttpError(400, `"price_max" cannot be lower than "price_min".`);
  }
}
