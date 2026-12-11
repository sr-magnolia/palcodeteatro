/** Global admin metrics: aggregate queries straight on the database. */
import { prisma } from "@/lib/prisma";
import {
  METRICS_WEEKS,
  TOP_PRODUCTIONS_LIMIT,
  bucketByRegion,
  fillWeeks,
  lastWeekStarts,
  type MetricsDto,
} from "@/lib/metrics-logic";

export async function getGlobalMetrics(now = new Date()): Promise<MetricsDto> {
  const since = new Date(`${lastWeekStarts(now, METRICS_WEEKS)[0]}T00:00:00Z`);

  const [signupRows, regionRows, topRows] = await Promise.all([
    prisma.$queryRaw<{ week_start: string; count: number }[]>`
      SELECT to_char(date_trunc('week', created_at), 'YYYY-MM-DD') AS week_start,
             COUNT(*)::int AS count
      FROM users
      WHERE created_at >= ${since}
      GROUP BY 1`,
    // Country where the function was seen; falls back to the production's country.
    prisma.$queryRaw<{ country: string | null; count: number }[]>`
      SELECT lower(trim(COALESCE(d.seen_country, p.country))) AS country,
             COUNT(*)::int AS count
      FROM diary_entries d
      JOIN productions p ON p.id = d.production_id
      GROUP BY 1`,
    prisma.diaryEntry.groupBy({
      by: ["production_id"],
      _count: { _all: true },
      orderBy: [{ _count: { production_id: "desc" } }, { production_id: "asc" }],
      take: TOP_PRODUCTIONS_LIMIT,
    }),
  ]);

  const productions = await prisma.production.findMany({
    where: { id: { in: topRows.map((r) => r.production_id) } },
    select: { id: true, play: { select: { title_es: true } } },
  });
  const titles = new Map(productions.map((p) => [p.id, p.play.title_es]));

  return {
    signups_per_week: fillWeeks(signupRows, now),
    logs_per_region: bucketByRegion(regionRows),
    top_productions: topRows.map((r) => ({
      production_id: r.production_id,
      title: titles.get(r.production_id) ?? "",
      log_count: r._count._all,
    })),
  };
}
