/**
 * Pure logic for the yearly "Wrapped" summary (Requirement 8): given the
 * user's diary entries and scored reviews of one year, computes the totals.
 */

export type WrappedEntry = {
  /** Country where the performance was seen. */
  country: string | null;
  genre: string | null;
};

export type WrappedReview = {
  production_title: string;
  score: number;
  /** ISO timestamp, used to break ties (latest wins). */
  created_at: string;
};

export type WrappedStats = {
  year: number;
  total_plays: number;
  countries: string[];
  favorite_genre: string | null;
  top_rated: { title: string; score: number } | null;
};

/** [start, end) of a calendar year in UTC (diary dates are stored as UTC dates). */
export function yearRange(year: number): { start: Date; end: Date } {
  return { start: new Date(Date.UTC(year, 0, 1)), end: new Date(Date.UTC(year + 1, 0, 1)) };
}

function mostFrequent(values: (string | null | undefined)[]): string | null {
  const counts = new Map<string, number>();
  for (const v of values) {
    const name = v?.trim();
    if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  let best: string | null = null;
  let bestCount = 0;
  for (const [name, count] of counts) {
    if (count > bestCount || (count === bestCount && best !== null && name.localeCompare(best) < 0)) {
      best = name;
      bestCount = count;
    }
  }
  return best;
}

export function computeWrapped(
  year: number,
  entries: WrappedEntry[],
  reviews: WrappedReview[],
): WrappedStats {
  const countries = [
    ...new Set(entries.map((e) => e.country?.trim()).filter((c): c is string => !!c)),
  ].sort((a, b) => a.localeCompare(b));

  let top: WrappedReview | null = null;
  for (const r of reviews) {
    if (!top || r.score > top.score || (r.score === top.score && r.created_at > top.created_at)) {
      top = r;
    }
  }

  return {
    year,
    total_plays: entries.length,
    countries,
    favorite_genre: mostFrequent(entries.map((e) => e.genre)),
    top_rated: top ? { title: top.production_title, score: top.score } : null,
  };
}

/** Card metadata (all strings) for the `wrapped` card type. */
export function wrappedCardMetadata(stats: WrappedStats): Record<string, string> {
  const m: Record<string, string> = {
    year: String(stats.year),
    total_plays: String(stats.total_plays),
    countries: String(stats.countries.length),
  };
  if (stats.favorite_genre) m.top_genre = stats.favorite_genre;
  if (stats.top_rated) {
    m.top_production = stats.top_rated.title;
    m.top_score = String(stats.top_rated.score);
  }
  return m;
}
