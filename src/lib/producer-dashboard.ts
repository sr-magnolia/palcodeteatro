/**
 * Data access for the producer dashboard (Requirement 9.3). Everything returned
 * is aggregated; no spectator identifiers (sub, email, name) leave this module.
 */
import { Prisma } from "../../generated/prisma/client";
import { AuthError } from "@/lib/auth";
import { HttpError } from "@/lib/api";
import { dynamicProgress, weekStart, type ExportData } from "@/lib/producer-dashboard-logic";
import { requireProductionWriter } from "@/lib/production-access";
import { prisma } from "@/lib/prisma";
import { getProductionRating } from "@/lib/ratings";

/**
 * Verified producer who created the production, or an admin. 403 for anyone else
 * (including producers of other productions), 404 if the production is unknown.
 */
export async function requireProductionOwner(request: Request, productionId: number) {
  const { user, isAdmin } = await requireProductionWriter(request);
  const production = await prisma.production.findUnique({
    where: { id: productionId },
    select: {
      id: true,
      // Dynamics are tied to one company: the production's first (lowest id) co-producer.
      companies: { select: { company_id: true }, orderBy: { company_id: "asc" }, take: 1 },
      created_by_sub: true,
      play: { select: { title_es: true, title_en: true } },
    },
  });
  if (!production) throw new HttpError(404, "Production not found.");
  if (!isAdmin && production.created_by_sub !== user.sub) {
    throw new AuthError(403, "Only the producer of this production or an admin can access it.");
  }
  return { user, isAdmin, production };
}

export type DashboardMetrics = {
  registered_spectators: number;
  average_rating: number | null;
  rated_reviews: number;
  reviews_per_week: { week: string; reviews: number }[];
  cities: { city: string; spectators: number }[];
};

export async function getDashboardMetrics(productionId: number): Promise<DashboardMetrics> {
  const [spectators, weekly, cities, rating] = await Promise.all([
    prisma.$queryRaw<{ n: number }[]>(Prisma.sql`
      SELECT COUNT(DISTINCT user_sub)::int AS n
      FROM diary_entries WHERE production_id = ${productionId}`),
    prisma.review.findMany({
      where: { production_id: productionId, is_hidden: false },
      select: { created_at: true },
    }),
    prisma.$queryRaw<{ city: string; spectators: number }[]>(Prisma.sql`
      SELECT COALESCE(NULLIF(d.seen_city, ''), t.city, p.city) AS city,
             COUNT(DISTINCT d.user_sub)::int AS spectators
      FROM diary_entries d
      JOIN productions p ON p.id = d.production_id
      LEFT JOIN theaters t ON t.id = d.theater_id
      WHERE d.production_id = ${productionId}
      GROUP BY 1
      ORDER BY spectators DESC, city
      LIMIT 20`),
    getProductionRating(productionId),
  ]);

  const perWeek = new Map<string, number>();
  for (const r of weekly) {
    const w = weekStart(r.created_at);
    perWeek.set(w, (perWeek.get(w) ?? 0) + 1);
  }
  const reviews_per_week = [...perWeek.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([week, reviews]) => ({ week, reviews }));

  return {
    registered_spectators: spectators[0]?.n ?? 0,
    average_rating: rating.average,
    rated_reviews: rating.count,
    reviews_per_week,
    cities,
  };
}

export async function getProductionDynamics(productionId: number) {
  const rows = await prisma.engagementDynamic.findMany({
    where: { production_id: productionId },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    include: { _count: { select: { completions: true } } },
  });
  return rows.map((d) => ({
    id: d.id,
    type: d.type,
    title: d.title,
    description: d.description,
    conditions: d.conditions,
    status: d.status,
    starts_at: d.starts_at.toISOString(),
    ends_at: d.ends_at.toISOString(),
    completions: d._count.completions,
    progress: dynamicProgress(d._count.completions, d.conditions),
  }));
}

export async function getExportData(productionId: number): Promise<ExportData> {
  const [metrics, dynamics] = await Promise.all([
    getDashboardMetrics(productionId),
    getProductionDynamics(productionId),
  ]);
  const { cities, ...rest } = metrics;
  return {
    production_id: productionId,
    ...rest,
    cities: cities.map((c) => ({ city: c.city, spectators: c.spectators })),
    dynamics: dynamics.map((d) => {
      const target = (d.conditions as { target?: unknown } | null)?.target;
      return {
        id: d.id,
        type: d.type,
        status: d.status,
        completions: d.completions,
        target: typeof target === "number" ? target : null,
      };
    }),
  };
}
