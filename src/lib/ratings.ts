/**
 * Rating/review access for the catalog API, backed by the reviews table.
 * Ratings are averages of `overall_score`; reviews without one are ignored.
 */

import { prisma } from "@/lib/prisma";

export type RatingSummary = {
  average: number | null;
  count: number;
};

export type ReviewItem = {
  id: number;
  overall_score: number | null;
  review_text: string | null;
  review_language: "es" | "en";
  region_tag: "mx" | "us" | "intl";
  has_spoiler: boolean;
  created_at: string;
};

export const EMPTY_RATING: RatingSummary = { average: null, count: 0 };

const round1 = (n: number) => Math.round(n * 10) / 10;

export async function getProductionRating(productionId: number): Promise<RatingSummary> {
  const agg = await prisma.review.aggregate({
    where: { production_id: productionId, is_hidden: false, overall_score: { not: null } },
    _avg: { overall_score: true },
    _count: { overall_score: true },
  });
  if (agg._avg.overall_score == null) return EMPTY_RATING;
  return { average: round1(Number(agg._avg.overall_score)), count: agg._count.overall_score };
}

export async function getProductionReviews(productionId: number): Promise<ReviewItem[]> {
  const rows = await prisma.review.findMany({
    where: { production_id: productionId, is_hidden: false },
    orderBy: [{ created_at: "desc" }, { id: "desc" }],
    take: 50,
    select: {
      id: true,
      overall_score: true,
      review_text: true,
      review_language: true,
      region_tag: true,
      has_spoiler: true,
      created_at: true,
    },
  });
  return rows.map((r) => ({
    ...r,
    overall_score: r.overall_score == null ? null : Number(r.overall_score),
    created_at: r.created_at.toISOString(),
  }));
}

/** Sum and count of overall scores per play, aggregated over all its productions. */
async function playTotals(
  playIds?: number[]
): Promise<Map<number, { sum: number; count: number }>> {
  const groups = await prisma.review.groupBy({
    by: ["production_id"],
    where: {
      is_hidden: false,
      overall_score: { not: null },
      ...(playIds ? { production: { play_id: { in: playIds } } } : {}),
    },
    _avg: { overall_score: true },
    _count: { overall_score: true },
  });
  if (groups.length === 0) return new Map();
  const productions = await prisma.production.findMany({
    where: { id: { in: groups.map((g) => g.production_id) } },
    select: { id: true, play_id: true },
  });
  const playOf = new Map(productions.map((p) => [p.id, p.play_id]));
  const totals = new Map<number, { sum: number; count: number }>();
  for (const g of groups) {
    const playId = playOf.get(g.production_id);
    if (playId === undefined) continue;
    const t = totals.get(playId) ?? { sum: 0, count: 0 };
    t.sum += Number(g._avg.overall_score) * g._count.overall_score;
    t.count += g._count.overall_score;
    totals.set(playId, t);
  }
  return totals;
}

export async function getPlayRatings(playIds: number[]): Promise<Map<number, RatingSummary>> {
  const totals = playIds.length > 0 ? await playTotals(playIds) : new Map();
  return new Map(
    playIds.map((id) => {
      const t = totals.get(id);
      return [id, t ? { average: round1(t.sum / t.count), count: t.count } : EMPTY_RATING];
    })
  );
}

/** Ids of plays whose average rating is >= `min`. */
export async function getPlayIdsWithMinRating(min: number): Promise<number[]> {
  const totals = await playTotals();
  return [...totals.entries()].filter(([, t]) => t.sum / t.count >= min).map(([id]) => id);
}
