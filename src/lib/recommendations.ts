/**
 * Recommendation engine v1 (Requirement 5.4, 7.6).
 *
 * Crosses the genres of productions rated >= 3.5, the companies of productions
 * the user has seen, the active region and identity-game data. Users without
 * history get the most popular productions. Productions already in the diary
 * (and other productions of the same play) are never recommended.
 */

import { regionOf, type Region } from "@/lib/catalog";
import { userRegion } from "@/lib/home";
import { prisma } from "@/lib/prisma";
import {
  AFFINITY_MIN_COMMON,
  AFFINITY_USERS_SIZE,
  RECOMMENDATION_SIZE,
  countCommonChoices,
  likedGenreWeights,
  rankByPopularity,
  rankCandidates,
  type Candidate,
  type GameChoices,
  type RecommendationReason,
  type Scored,
  type TasteProfile,
} from "@/lib/recommendations-logic";

const CANDIDATE_LIMIT = 500;
const AFFINITY_SCAN_LIMIT = 500;

export type RecommendedProduction = {
  id: number;
  play_id: number;
  title_es: string;
  title_en: string;
  city: string;
  country: string;
  region: Region;
  genre: string;
  reasons: RecommendationReason[];
};

export type AffinityUser = {
  id: number;
  username: string;
  display_name: string;
  common_choices: number;
};

export type Recommendations = {
  /** True when the user has no diary/ratings and defaults were used. */
  default: boolean;
  productions: RecommendedProduction[];
  affinity_users: AffinityUser[];
};

type UserLike = {
  id: number;
  cognito_sub: string;
  main_region: Region | null;
  origin_country: string | null;
  favorite_genres?: string[];
};

type GameRow = {
  dream_role: { play_id: number } | null;
  dream_role_character: string | null;
  thousand_times: { play_id: number } | null;
  would_live_in: { play_id: number } | null;
};

const gameInclude = {
  dream_role: { select: { play_id: true } },
  thousand_times: { select: { play_id: true } },
  would_live_in: { select: { play_id: true } },
} as const;

function toChoices(g: GameRow): GameChoices {
  return {
    dream_role:
      g.dream_role && g.dream_role_character
        ? { play_id: g.dream_role.play_id, character: g.dream_role_character }
        : null,
    thousand_times: g.thousand_times?.play_id ?? null,
    would_live_in: g.would_live_in?.play_id ?? null,
  };
}

/** Other users sharing >= 2 identity-game choices with `userId`, strongest first. */
export async function getAffinityUsers(
  userId: number,
  limit = AFFINITY_USERS_SIZE,
): Promise<(AffinityUser & { choices: GameChoices })[]> {
  const mine = await prisma.identityGame.findUnique({
    where: { user_id: userId },
    include: gameInclude,
  });
  if (!mine) return [];
  const myChoices = toChoices(mine);

  const myPlays = [
    myChoices.dream_role?.play_id,
    myChoices.thousand_times,
    myChoices.would_live_in,
  ].filter((id): id is number => id != null);
  if (myPlays.length < AFFINITY_MIN_COMMON) return [];

  const sameProduction = { play_id: { in: myPlays } };
  const others = await prisma.identityGame.findMany({
    where: {
      user_id: { not: userId },
      user: { username: { not: null } },
      OR: [
        { dream_role: sameProduction },
        { thousand_times: sameProduction },
        { would_live_in: sameProduction },
      ],
    },
    include: { ...gameInclude, user: { select: { id: true, username: true, display_name: true } } },
    take: AFFINITY_SCAN_LIMIT,
  });

  return others
    .map((g) => {
      const choices = toChoices(g);
      return { g, choices, common: countCommonChoices(myChoices, choices) };
    })
    .filter((x) => x.common >= AFFINITY_MIN_COMMON && x.g.user.username)
    .sort((a, b) => b.common - a.common || a.g.user.id - b.g.user.id)
    .slice(0, limit)
    .map(({ g, choices, common }) => ({
      id: g.user.id,
      username: g.user.username as string,
      display_name: g.user.display_name,
      common_choices: common,
      choices,
    }));
}

function toRecommended(
  s: Scored,
  rows: Map<number, { city: string; country: string; play: { title_es: string; title_en: string } }>,
): RecommendedProduction {
  const row = rows.get(s.candidate.id)!;
  return {
    id: s.candidate.id,
    play_id: s.candidate.play_id,
    title_es: row.play.title_es,
    title_en: row.play.title_en,
    city: row.city,
    country: row.country,
    region: s.candidate.region,
    genre: s.candidate.genre,
    reasons: s.reasons,
  };
}

export async function getRecommendations(
  user: UserLike,
  now: Date = new Date(),
): Promise<Recommendations> {
  const [diary, ratings, myGame] = await Promise.all([
    prisma.diaryEntry.findMany({
      where: { user_sub: user.cognito_sub },
      select: {
        production_id: true,
        production: { select: { play_id: true, companies: { select: { company_id: true } } } },
      },
    }),
    prisma.review.findMany({
      where: {
        user_sub: user.cognito_sub,
        is_hidden: false,
        overall_score: { gte: 3.5 },
      },
      select: {
        overall_score: true,
        production: {
          select: {
            id: true,
            play_id: true,
            companies: { select: { company_id: true } },
            play: { select: { genre: true } },
          },
        },
      },
    }),
    prisma.identityGame.findUnique({
      where: { user_id: user.id },
      include: {
        dream_role: { select: { play: { select: { genre: true } } } },
        thousand_times: { select: { play: { select: { genre: true } } } },
        would_live_in: { select: { play: { select: { genre: true } } } },
      },
    }),
  ]);

  const seenProductionIds = new Set(diary.map((d) => d.production_id));
  const seenPlayIds = new Set(diary.map((d) => d.production.play_id));
  // Rated productions count as seen too, even when the diary entry is missing.
  for (const r of ratings) {
    seenProductionIds.add(r.production.id);
    seenPlayIds.add(r.production.play_id);
  }
  const hasHistory = diary.length > 0 || ratings.length > 0;

  const [affinity, productions] = await Promise.all([
    getAffinityUsers(user.id),
    prisma.production.findMany({
      where: {
        approval_status: "approved",
        id: { notIn: [...seenProductionIds] },
        play_id: { notIn: [...seenPlayIds] },
        OR: [{ end_date: null }, { end_date: { gte: now } }],
      },
      select: {
        id: true,
        play_id: true,
        companies: { select: { company_id: true } },
        city: true,
        country: true,
        play: { select: { title_es: true, title_en: true, genre: true } },
      },
      orderBy: { id: "desc" },
      take: CANDIDATE_LIMIT,
    }),
  ]);

  const ids = productions.map((p) => p.id);
  const [reviewCounts, diaryCounts] = await Promise.all([
    prisma.review.groupBy({
      by: ["production_id"],
      where: { production_id: { in: ids }, is_hidden: false },
      _count: { _all: true },
    }),
    prisma.diaryEntry.groupBy({
      by: ["production_id"],
      where: { production_id: { in: ids } },
      _count: { _all: true },
    }),
  ]);
  const popularity = new Map<number, number>();
  for (const g of [...reviewCounts, ...diaryCounts]) {
    popularity.set(g.production_id, (popularity.get(g.production_id) ?? 0) + g._count._all);
  }

  const rows = new Map(productions.map((p) => [p.id, p]));
  const candidates: Candidate[] = productions.map((p) => ({
    id: p.id,
    play_id: p.play_id,
    genre: p.play.genre,
    company_ids: p.companies.map((l) => l.company_id),
    region: regionOf(p.country),
    popularity: popularity.get(p.id) ?? 0,
  }));

  const region = userRegion(user);
  const limit = RECOMMENDATION_SIZE;
  let ranked: Scored[];

  if (!hasHistory) {
    // Requirement 5.4: no history -> general popularity.
    ranked = rankByPopularity(candidates, limit);
  } else {
    const genreWeights = likedGenreWeights(
      ratings.map((r) => ({
        genre: r.production.play.genre,
        score: r.overall_score === null ? null : Number(r.overall_score),
      })),
    );
    // Identity-game picks signal taste for their genres.
    for (const p of [myGame?.dream_role, myGame?.thousand_times, myGame?.would_live_in]) {
      if (p) genreWeights.set(p.play.genre, (genreWeights.get(p.play.genre) ?? 0) + 1);
    }
    for (const g of user.favorite_genres ?? []) genreWeights.set(g, (genreWeights.get(g) ?? 0) + 1);
    const taste: TasteProfile = {
      genreWeights,
      companyIds: new Set(
        [...diary, ...ratings].flatMap((e) => e.production.companies.map((l) => l.company_id)),
      ),
      region,
      seenProductionIds,
      seenPlayIds,
      affinityPlayIds: new Set(
        affinity.flatMap((a) =>
          [a.choices.dream_role?.play_id, a.choices.thousand_times, a.choices.would_live_in].filter(
            (id): id is number => id != null,
          ),
        ),
      ),
    };
    ranked = rankCandidates(candidates, taste, limit);
  }

  return {
    default: !hasHistory,
    productions: ranked.map((s) => toRecommended(s, rows)),
    affinity_users: affinity.map(({ choices: _choices, ...u }) => u),
  };
}
