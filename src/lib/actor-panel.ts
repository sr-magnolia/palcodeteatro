/**
 * Data access for the actor audience panel (Requirement 9.2).
 *
 * Privacy: every audience query joins `users` and filters on
 * `allow_actor_tracking = true` in SQL, so non-consenting spectators never leave
 * the database. The actor's productions come from `persons.user_id`.
 */
import { Prisma } from "../../generated/prisma/client";
import { mostFrequentFans } from "@/lib/actor-panel-logic";
import { prisma } from "@/lib/prisma";

export type ProductionAudience = {
  production_id: number;
  title_es: string;
  title_en: string;
  city: string;
  unique_spectators: number;
};
export type CityAudience = { production_id: number; city: string; unique_spectators: number };
export type TopFan = {
  user_id: number;
  display_name: string;
  username: string | null;
  visits: number;
  productions: number;
  is_top: boolean;
};

export async function getActorProductionIds(actorUserId: number): Promise<number[]> {
  const rows = await prisma.productionPerson.findMany({
    where: { person: { user_id: actorUserId } },
    select: { production_id: true },
  });
  return rows.map((r) => r.production_id);
}

export async function getAudienceByProduction(productionIds: number[]) {
  if (productionIds.length === 0) return [];
  const [totals, byCity] = await Promise.all([
    prisma.$queryRaw<{ production_id: number; unique_spectators: number }[]>(Prisma.sql`
      SELECT d.production_id, COUNT(DISTINCT d.user_sub)::int AS unique_spectators
      FROM diary_entries d
      JOIN users u ON u.cognito_sub = d.user_sub AND u.allow_actor_tracking = true
      WHERE d.production_id = ANY(${productionIds}::int[])
      GROUP BY d.production_id`),
    prisma.$queryRaw<CityAudience[]>(Prisma.sql`
      SELECT d.production_id,
             COALESCE(NULLIF(d.seen_city, ''), t.city, p.city) AS city,
             COUNT(DISTINCT d.user_sub)::int AS unique_spectators
      FROM diary_entries d
      JOIN users u ON u.cognito_sub = d.user_sub AND u.allow_actor_tracking = true
      JOIN productions p ON p.id = d.production_id
      LEFT JOIN theaters t ON t.id = d.theater_id
      WHERE d.production_id = ANY(${productionIds}::int[])
      GROUP BY d.production_id, 2
      ORDER BY unique_spectators DESC, city`),
  ]);
  const productions = await prisma.production.findMany({
    where: { id: { in: productionIds } },
    select: { id: true, play: { select: { title_es: true, title_en: true } } },
  });
  const totalById = new Map(totals.map((t) => [t.production_id, t.unique_spectators]));
  return productions
    .map((p) => ({
      production_id: p.id,
      title_es: p.play.title_es,
      title_en: p.play.title_en,
      unique_spectators: totalById.get(p.id) ?? 0,
      cities: byCity.filter((c) => c.production_id === p.id),
    }))
    .sort((a, b) => b.unique_spectators - a.unique_spectators || a.production_id - b.production_id);
}

/** Opted-in fans ordered by number of diary entries in the actor's productions. */
export async function getTopFans(productionIds: number[], limit = 10): Promise<TopFan[]> {
  if (productionIds.length === 0) return [];
  const rows = await prisma.$queryRaw<Omit<TopFan, "is_top">[]>(Prisma.sql`
    SELECT u.id AS user_id, u.display_name, u.username,
           COUNT(*)::int AS visits,
           COUNT(DISTINCT d.production_id)::int AS productions
    FROM diary_entries d
    JOIN users u ON u.cognito_sub = d.user_sub AND u.allow_actor_tracking = true
    WHERE d.production_id = ANY(${productionIds}::int[])
    GROUP BY u.id
    ORDER BY visits DESC, u.id
    LIMIT ${limit}`);
  const top = new Set(mostFrequentFans(rows).map((f) => f.user_id));
  return rows.map((r) => ({ ...r, is_top: top.has(r.user_id) }));
}

export async function getReviewWall(productionIds: number[], limit = 30) {
  if (productionIds.length === 0) return [];
  const rows = await prisma.review.findMany({
    where: { production_id: { in: productionIds }, is_hidden: false },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    take: limit,
    select: {
      id: true,
      production_id: true,
      overall_score: true,
      review_text: true,
      review_language: true,
      has_spoiler: true,
      created_at: true,
      production: { select: { play: { select: { title_es: true, title_en: true } } } },
    },
  });
  return rows.map((r) => ({
    id: r.id,
    production_id: r.production_id,
    title_es: r.production.play.title_es,
    title_en: r.production.play.title_en,
    overall_score: r.overall_score ? r.overall_score.toNumber() : null,
    review_text: r.review_text,
    review_language: r.review_language,
    has_spoiler: r.has_spoiler,
    created_at: r.created_at.toISOString(),
  }));
}
