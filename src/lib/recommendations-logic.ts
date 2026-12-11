/**
 * Pure rules of the recommendation engine v1 (Requirement 5.4, 7.6).
 * No database access here so they can be unit tested.
 */

import type { Region } from "@/lib/catalog";

/** Only productions rated at least this high shape the user's genre taste. */
export const MIN_LIKED_SCORE = 3.5;
/** Shared identity-game answers needed for "afinidad teatral alta". */
export const AFFINITY_MIN_COMMON = 2;
export const RECOMMENDATION_SIZE = 10;
export const AFFINITY_USERS_SIZE = 6;

export type RecommendationReason = "genre" | "company" | "region" | "identity" | "popular";

export type Candidate = {
  id: number;
  play_id: number;
  genre: string;
  company_id: number | null;
  region: Region;
  /** Diary entries + reviews of the production (tie-breaker and default ranking). */
  popularity: number;
};

export type TasteProfile = {
  /** Genre -> number of productions rated >= MIN_LIKED_SCORE (plus identity picks). */
  genreWeights: Map<string, number>;
  /** Companies of the productions the user has seen. */
  companyIds: Set<number>;
  region: Region | null;
  /** Productions and plays already in the user's diary: never recommended. */
  seenProductionIds: Set<number>;
  seenPlayIds: Set<number>;
  /** Plays chosen in identity games by users with high theatrical affinity. */
  affinityPlayIds: Set<number>;
};

export type Scored = { candidate: Candidate; score: number; reasons: RecommendationReason[] };

const GENRE_POINTS = 3;
const COMPANY_POINTS = 2;
const REGION_POINTS = 1;
const IDENTITY_POINTS = 2;

/** Counts genres of productions rated >= 3.5 (null scores are ignored). */
export function likedGenreWeights(
  rated: { genre: string; score: number | null }[],
): Map<string, number> {
  const weights = new Map<string, number>();
  for (const r of rated) {
    if (r.score === null || r.score < MIN_LIKED_SCORE) continue;
    weights.set(r.genre, (weights.get(r.genre) ?? 0) + 1);
  }
  return weights;
}

export function scoreCandidate(c: Candidate, taste: TasteProfile): Scored {
  const reasons: RecommendationReason[] = [];
  let score = 0;

  const maxWeight = Math.max(0, ...taste.genreWeights.values());
  const weight = taste.genreWeights.get(c.genre) ?? 0;
  if (weight > 0 && maxWeight > 0) {
    score += GENRE_POINTS * (weight / maxWeight);
    reasons.push("genre");
  }
  if (c.company_id !== null && taste.companyIds.has(c.company_id)) {
    score += COMPANY_POINTS;
    reasons.push("company");
  }
  if (taste.region && c.region === taste.region) {
    score += REGION_POINTS;
    reasons.push("region");
  }
  if (taste.affinityPlayIds.has(c.play_id)) {
    score += IDENTITY_POINTS;
    reasons.push("identity");
  }
  // Popularity only breaks ties between otherwise similar candidates.
  score += Math.log1p(c.popularity) * 0.2;
  if (reasons.length === 0) reasons.push("popular");
  return { candidate: c, score, reasons };
}

/** Ranks candidates for a user with history; never returns already-seen works. */
export function rankCandidates(
  candidates: Candidate[],
  taste: TasteProfile,
  limit = RECOMMENDATION_SIZE,
): Scored[] {
  return candidates
    .filter((c) => !taste.seenProductionIds.has(c.id) && !taste.seenPlayIds.has(c.play_id))
    .map((c) => scoreCandidate(c, taste))
    .sort((a, b) => b.score - a.score || b.candidate.popularity - a.candidate.popularity || a.candidate.id - b.candidate.id)
    .slice(0, limit);
}

/** Default recommendations for users without history: most popular first. */
export function rankByPopularity(
  candidates: Candidate[],
  limit = RECOMMENDATION_SIZE,
): Scored[] {
  return [...candidates]
    .sort((a, b) => b.popularity - a.popularity || a.id - b.id)
    .slice(0, limit)
    .map((candidate) => ({ candidate, score: candidate.popularity, reasons: ["popular"] }));
}

export type GameChoices = {
  dream_role: { play_id: number; character: string } | null;
  thousand_times: number | null;
  would_live_in: number | null;
};

/** Number of the three choice games where both users gave the same answer. */
export function countCommonChoices(a: GameChoices, b: GameChoices): number {
  let common = 0;
  if (
    a.dream_role &&
    b.dream_role &&
    a.dream_role.play_id === b.dream_role.play_id &&
    a.dream_role.character.trim().toLowerCase() === b.dream_role.character.trim().toLowerCase()
  ) {
    common++;
  }
  if (a.thousand_times !== null && a.thousand_times === b.thousand_times) common++;
  if (a.would_live_in !== null && a.would_live_in === b.would_live_in) common++;
  return common;
}

export function hasHighAffinity(a: GameChoices, b: GameChoices): boolean {
  return countCommonChoices(a, b) >= AFFINITY_MIN_COMMON;
}
