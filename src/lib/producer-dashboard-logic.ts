/**
 * Pure logic of the producer dashboard (Requirement 9.3): validation of
 * attendance dynamics, progress calculation and the anonymised CSV export.
 */
import { HttpError, date, int, rejectUnknownKeys, str } from "@/lib/api";

export const DYNAMIC_TYPES = [
  "comeback_challenge",
  "group_checkin",
  "premiere_critic",
  "season_marathon",
] as const;
export type DynamicTypeValue = (typeof DYNAMIC_TYPES)[number];

export type DynamicConditions = { target: number; required_visits?: number };

export type DynamicInput = {
  type: DynamicTypeValue;
  title: string;
  description: string | null;
  conditions: DynamicConditions;
  starts_at: Date;
  ends_at: Date;
};

/** Validates POST /api/productions/[id]/dynamics. */
export function validateDynamic(body: Record<string, unknown>): DynamicInput {
  rejectUnknownKeys(body, ["type", "title", "description", "conditions", "starts_at", "ends_at"]);
  if (typeof body.type !== "string" || !(DYNAMIC_TYPES as readonly string[]).includes(body.type)) {
    throw new HttpError(400, `"type" must be one of: ${DYNAMIC_TYPES.join(", ")}.`);
  }
  const title = str(body, "title", { required: true, max: 120 }) as string;
  const description = str(body, "description", { max: 1000, nullable: true }) ?? null;

  const c = body.conditions;
  if (typeof c !== "object" || c === null || Array.isArray(c)) {
    throw new HttpError(400, `"conditions" must be an object.`);
  }
  const cond = c as Record<string, unknown>;
  rejectUnknownKeys(cond, ["target", "required_visits"]);
  const target = int(cond, "target", { required: true, min: 1, max: 1_000_000 }) as number;
  const required_visits = int(cond, "required_visits", { min: 1, max: 100 }) ?? undefined;
  const conditions: DynamicConditions =
    required_visits === undefined ? { target } : { target, required_visits };

  const starts_at = date(body, "starts_at");
  const ends_at = date(body, "ends_at");
  if (!starts_at) throw new HttpError(400, `"starts_at" is required.`);
  if (!ends_at) throw new HttpError(400, `"ends_at" is required.`);
  if (ends_at < starts_at) throw new HttpError(400, `"ends_at" cannot be before "starts_at".`);

  return { type: body.type as DynamicTypeValue, title, description, conditions, starts_at, ends_at };
}

/** Completion progress as a 0-100 integer; invalid targets give 0. */
export function dynamicProgress(completions: number, conditions: unknown): number {
  const target =
    typeof conditions === "object" && conditions !== null
      ? (conditions as { target?: unknown }).target
      : undefined;
  if (typeof target !== "number" || !Number.isFinite(target) || target <= 0) return 0;
  return Math.min(100, Math.floor((Math.max(0, completions) / target) * 100));
}

/** Monday (UTC) of the week containing `d`, as YYYY-MM-DD. */
export function weekStart(d: Date): string {
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  const monday = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
  return monday.toISOString().slice(0, 10);
}

/** Cities with fewer distinct spectators than this are not itemised in the CSV. */
export const MIN_CITY_GROUP = 3;

export type ExportData = {
  production_id: number;
  registered_spectators: number;
  average_rating: number | null;
  rated_reviews: number;
  reviews_per_week: { week: string; reviews: number }[];
  cities: { city: string; spectators: number }[];
  dynamics: { id: number; type: string; status: string; completions: number; target: number | null }[];
};

/** Neutralises spreadsheet formula injection and quotes the field when needed. */
export function csvCell(value: string | number | null): string {
  if (value === null) return "";
  let s = String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/**
 * Builds the engagement CSV: columns `section,label,value`. Only aggregates are
 * written. Cities below MIN_CITY_GROUP spectators are folded into one "other" row
 * so a lone spectator cannot be singled out.
 */
export function buildExportCsv(data: ExportData): string {
  const rows: (string | number | null)[][] = [["section", "label", "value"]];
  rows.push(["summary", "production_id", data.production_id]);
  rows.push(["summary", "registered_spectators", data.registered_spectators]);
  rows.push(["summary", "average_rating", data.average_rating]);
  rows.push(["summary", "rated_reviews", data.rated_reviews]);
  for (const w of data.reviews_per_week) rows.push(["reviews_per_week", w.week, w.reviews]);

  let other = 0;
  for (const c of data.cities) {
    if (c.spectators >= MIN_CITY_GROUP) rows.push(["city_interest", c.city, c.spectators]);
    else other += c.spectators;
  }
  if (other > 0) rows.push(["city_interest", "other", other]);

  for (const d of data.dynamics) {
    rows.push(["dynamic_completions", `${d.id}:${d.type}:${d.status}`, d.completions]);
    if (d.target !== null) rows.push(["dynamic_target", `${d.id}:${d.type}:${d.status}`, d.target]);
  }
  return rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}
