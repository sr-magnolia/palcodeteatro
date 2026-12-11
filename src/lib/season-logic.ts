/**
 * Active-season progress for followed companies (Requirement 6.4). Pure logic.
 *
 * A company's active season is the set of plays it has an approved production of
 * that has not ended yet (running or upcoming). A play counts as seen when the
 * user has a diary entry for any production of that play.
 */

export type SeasonProduction = { play_id: number; start_date: Date | null; end_date: Date | null };

export type SeasonProgress = { total: number; seen: number; remaining: number };

/** Productions without any run date are not part of a season; ended ones are excluded. */
export function isInActiveSeason(p: SeasonProduction, now: Date): boolean {
  if (!p.start_date && !p.end_date) return false;
  return !(p.end_date && p.end_date < now);
}

export function seasonPlayIds(productions: SeasonProduction[], now: Date): number[] {
  return [...new Set(productions.filter((p) => isInActiveSeason(p, now)).map((p) => p.play_id))];
}

export function seasonProgress(seasonPlays: number[], seenPlays: Iterable<number>): SeasonProgress {
  const seenSet = new Set(seenPlays);
  const total = new Set(seasonPlays).size;
  const seen = new Set(seasonPlays.filter((id) => seenSet.has(id))).size;
  return { total, seen, remaining: total - seen };
}
