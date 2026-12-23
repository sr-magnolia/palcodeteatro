/**
 * Builds the public profile payload (Requirement 4): viewed performances,
 * average rating, featured reviews, lists, wishlist and statistics.
 * Never exposes private data (diary notes, seats, email, Cognito sub).
 */

import { prisma } from "@/lib/prisma";

/** Registered performances needed before statistics are shown. */
export const STATS_MIN_ENTRIES = 5;

export type CountItem = { name: string; count: number };

export type ProfileProduction = {
  id: number;
  play_id: number;
  title_es: string;
  title_en: string;
  city: string;
  country: string;
};

export type Profile = {
  user: { id: number; username: string; display_name: string; created_at: string };
  /** Taste preferences captured during onboarding (public). */
  tastes: { genres: string[]; region: "mx" | "us" | "intl" | null; city: string | null };
  followers: number;
  following: number;
  viewed: {
    total: number;
    recent: { id: number; seen_at: string; production: ProfileProduction }[];
  };
  rating: { average: number | null; count: number };
  featured_reviews: {
    id: number;
    overall_score: number | null;
    review_text: string | null;
    review_language: "es" | "en";
    region_tag: "mx" | "us" | "intl";
    has_spoiler: boolean;
    like_count: number;
    production: ProfileProduction;
  }[];
  lists: { id: number; name: string; item_count: number }[];
  wishlist: ProfileProduction[];
  /** Null until the user has `progress.target` registered performances. */
  stats: {
    countries: CountItem[];
    cities: CountItem[];
    genres: CountItem[];
    companies: CountItem[];
  } | null;
  progress: { count: number; target: number };
};

function tally(values: (string | null | undefined)[]): CountItem[] {
  const map = new Map<string, number>();
  for (const v of values) {
    const name = v?.trim();
    if (name) map.set(name, (map.get(name) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 10);
}

const productionSelect = {
  id: true,
  play_id: true,
  city: true,
  country: true,
  play: { select: { title_es: true, title_en: true } },
} as const;

function toProduction(p: {
  id: number;
  play_id: number;
  city: string;
  country: string;
  play: { title_es: string; title_en: string };
}): ProfileProduction {
  return {
    id: p.id,
    play_id: p.play_id,
    title_es: p.play.title_es,
    title_en: p.play.title_en,
    city: p.city,
    country: p.country,
  };
}

export async function getProfile(user: {
  id: number;
  cognito_sub: string;
  username: string;
  display_name: string;
  created_at: Date;
  favorite_genres?: string[];
  main_region?: "mx" | "us" | "intl" | null;
  home_city?: string | null;
}): Promise<Profile> {
  const sub = user.cognito_sub;

  const [entries, ratingAgg, featured, lists, wishlist, followers, following] = await Promise.all([
    prisma.diaryEntry.findMany({
      where: { user_sub: sub },
      orderBy: [{ seen_at: "desc" }, { id: "desc" }],
      select: {
        id: true,
        seen_at: true,
        seen_country: true,
        seen_city: true,
        theater: { select: { city: true, country: true } },
        production: {
          select: {
            ...productionSelect,
            companies: { select: { company: { select: { name: true } } } },
            play: { select: { title_es: true, title_en: true, genre: true } },
          },
        },
      },
    }),
    prisma.review.aggregate({
      where: { user_sub: sub, is_hidden: false, overall_score: { not: null } },
      _avg: { overall_score: true },
      _count: { overall_score: true },
    }),
    prisma.review.findMany({
      where: { user_sub: sub, is_hidden: false, review_text: { not: null } },
      orderBy: [{ likes: { _count: "desc" } }, { overall_score: "desc" }, { id: "desc" }],
      take: 3,
      select: {
        id: true,
        overall_score: true,
        review_text: true,
        review_language: true,
        region_tag: true,
        has_spoiler: true,
        _count: { select: { likes: { where: { value: 1 } } } },
        production: { select: productionSelect },
      },
    }),
    prisma.list.findMany({
      where: { user_id: user.id, is_wishlist: false },
      orderBy: { created_at: "desc" },
      select: { id: true, name: true, _count: { select: { items: true } } },
    }),
    prisma.listItem.findMany({
      where: { list: { user_id: user.id, is_wishlist: true } },
      orderBy: { added_at: "desc" },
      select: { production: { select: productionSelect } },
    }),
    prisma.follow.count({ where: { followee_id: user.id } }),
    prisma.follow.count({ where: { follower_id: user.id } }),
  ]);

  const enough = entries.length >= STATS_MIN_ENTRIES;

  return {
    user: {
      id: user.id,
      username: user.username,
      display_name: user.display_name,
      created_at: user.created_at.toISOString(),
    },
    tastes: {
      genres: user.favorite_genres ?? [],
      region: user.main_region ?? null,
      city: user.home_city ?? null,
    },
    followers,
    following,
    viewed: {
      total: entries.length,
      recent: entries.slice(0, 10).map((e) => ({
        id: e.id,
        seen_at: e.seen_at.toISOString(),
        production: toProduction(e.production),
      })),
    },
    rating: {
      average:
        ratingAgg._avg.overall_score == null
          ? null
          : Math.round(Number(ratingAgg._avg.overall_score) * 10) / 10,
      count: ratingAgg._count.overall_score,
    },
    featured_reviews: featured.map((r) => ({
      id: r.id,
      overall_score: r.overall_score == null ? null : Number(r.overall_score),
      review_text: r.review_text,
      review_language: r.review_language,
      region_tag: r.region_tag,
      has_spoiler: r.has_spoiler,
      like_count: r._count.likes,
      production: toProduction(r.production),
    })),
    lists: lists.map((l) => ({ id: l.id, name: l.name, item_count: l._count.items })),
    wishlist: wishlist.map((i) => toProduction(i.production)),
    stats: enough
      ? {
          countries: tally(
            entries.map((e) => e.seen_country ?? e.theater?.country ?? e.production.country)
          ),
          cities: tally(entries.map((e) => e.seen_city ?? e.theater?.city ?? e.production.city)),
          genres: tally(entries.map((e) => e.production.play.genre)),
          companies: tally(entries.flatMap((e) => e.production.companies.map((l) => l.company.name))),
        }
      : null,
    progress: { count: entries.length, target: STATS_MIN_ENTRIES },
  };
}
