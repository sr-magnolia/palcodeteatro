/** Loads the user's real data for a year and computes the Wrapped stats. */

import { prisma } from "@/lib/prisma";
import { computeWrapped, yearRange, type WrappedStats } from "@/lib/wrapped-logic";

export async function getWrapped(cognitoSub: string, year: number): Promise<WrappedStats> {
  const { start, end } = yearRange(year);

  const [entries, reviews] = await Promise.all([
    prisma.diaryEntry.findMany({
      where: { user_sub: cognitoSub, seen_at: { gte: start, lt: end } },
      select: {
        seen_country: true,
        theater: { select: { country: true } },
        production: { select: { country: true, play: { select: { genre: true } } } },
      },
    }),
    prisma.review.findMany({
      where: {
        user_sub: cognitoSub,
        overall_score: { not: null },
        created_at: { gte: start, lt: end },
      },
      select: {
        overall_score: true,
        created_at: true,
        production: { select: { play: { select: { title_es: true } } } },
      },
    }),
  ]);

  return computeWrapped(
    year,
    entries.map((e) => ({
      country: e.seen_country ?? e.theater?.country ?? e.production.country,
      genre: e.production.play.genre,
    })),
    reviews.map((r) => ({
      production_title: r.production.play.title_es,
      score: Number(r.overall_score),
      created_at: r.created_at.toISOString(),
    })),
  );
}
