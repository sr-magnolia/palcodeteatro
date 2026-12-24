/**
 * Input validation for the tour and performance write endpoints.
 * `partial = true` is used for PUT (every field optional, at least one required).
 */
import { HttpError, date, definedOnly, int, rejectUnknownKeys, str } from "@/lib/api";
import { parseStartsAt } from "@/lib/schedule-logic";

export const PRODUCTION_STATUSES = ["scheduled", "cancelled"] as const;
export type ProductionStatusValue = (typeof PRODUCTION_STATUSES)[number];

export const PERFORMANCE_STATUSES = ["available", "sold_out", "cancelled"] as const;
export type PerformanceStatusValue = (typeof PERFORMANCE_STATUSES)[number];

export function oneOf<T extends string>(
  body: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
): T | undefined {
  const v = body[key];
  if (v === undefined) return undefined;
  if (typeof v !== "string" || !allowed.includes(v as T)) {
    throw new HttpError(400, `"${key}" must be one of: ${allowed.join(", ")}.`);
  }
  return v as T;
}

export function validateTour(body: Record<string, unknown>, partial: boolean) {
  rejectUnknownKeys(body, ["play_id", "name", "start_date", "end_date", "status"]);
  const req = !partial;
  const start_date = date(body, "start_date");
  const end_date = date(body, "end_date");
  if (start_date && end_date && end_date < start_date) {
    throw new HttpError(400, `"end_date" cannot be before "start_date".`);
  }
  const data = definedOnly({
    play_id: int(body, "play_id", { required: req, min: 1, max: 2_147_483_647 }) as number | undefined,
    name: str(body, "name", { required: req, max: 200 }) as string | undefined,
    start_date,
    end_date,
    status: oneOf(body, "status", PRODUCTION_STATUSES),
  });
  if (partial && Object.keys(data).length === 0) {
    throw new HttpError(400, "No updatable fields provided.");
  }
  return data;
}

/**
 * `starts_at` without a UTC offset is read in `theaterTimeZone` (the theater of the
 * production the performance belongs to).
 */
export function validatePerformance(
  body: Record<string, unknown>,
  partial: boolean,
  theaterTimeZone: string | null,
) {
  rejectUnknownKeys(body, ["starts_at", "hall", "status"]);
  const startsRaw = str(body, "starts_at", { required: !partial, max: 40 }) as string | undefined;
  const data = definedOnly({
    starts_at: startsRaw === undefined ? undefined : parseStartsAt(startsRaw, theaterTimeZone),
    hall: str(body, "hall", { max: 120, nullable: true }),
    status: oneOf(body, "status", PERFORMANCE_STATUSES),
  });
  if (partial && Object.keys(data).length === 0) {
    throw new HttpError(400, "No updatable fields provided.");
  }
  return data;
}
