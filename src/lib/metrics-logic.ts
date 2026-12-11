/** Pure helpers for the global admin metrics (no database access). */
import { regionOf } from "@/lib/catalog";

export const METRICS_WEEKS = 12;
export const TOP_PRODUCTIONS_LIMIT = 10;

export type WeeklySignups = { week_start: string; count: number };
export type RegionLogs = { region: "mx" | "us" | "intl"; count: number };
export type ActiveProduction = { production_id: number; title: string; log_count: number };

export type MetricsDto = {
  signups_per_week: WeeklySignups[];
  logs_per_region: RegionLogs[];
  top_productions: ActiveProduction[];
};

/** Monday 00:00 UTC of the week containing `date`, as YYYY-MM-DD. */
export function weekStartUtc(date: Date): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const offset = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - offset);
  return d.toISOString().slice(0, 10);
}

/** The last `weeks` week starts (oldest first), ending with the current week. */
export function lastWeekStarts(now: Date, weeks = METRICS_WEEKS): string[] {
  const current = new Date(`${weekStartUtc(now)}T00:00:00Z`);
  const out: string[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const d = new Date(current);
    d.setUTCDate(d.getUTCDate() - i * 7);
    out.push(d.toISOString().slice(0, 10));
  }
  return out;
}

/** Fills weeks with no signups with 0 so the series is continuous. */
export function fillWeeks(rows: { week_start: string; count: number }[], now: Date): WeeklySignups[] {
  const byWeek = new Map(rows.map((r) => [r.week_start, r.count]));
  return lastWeekStarts(now).map((week_start) => ({ week_start, count: byWeek.get(week_start) ?? 0 }));
}

/** Groups per-country log counts into mx / us / intl. Always returns all three regions. */
export function bucketByRegion(rows: { country: string | null; count: number }[]): RegionLogs[] {
  const totals = { mx: 0, us: 0, intl: 0 };
  for (const r of rows) totals[regionOf(r.country ?? "")] += r.count;
  return [
    { region: "mx", count: totals.mx },
    { region: "us", count: totals.us },
    { region: "intl", count: totals.intl },
  ];
}
