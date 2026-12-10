/**
 * Onboarding (Requirement 10): shared constants, preference validation and
 * the "productions near the user" query used by the suggestions step.
 *
 * Favourite genres are stored as `Play.genre` values (Spanish, as seeded), so
 * they can be matched directly against the catalog.
 */

import { HttpError, rejectUnknownKeys, str } from "@/lib/api";
import { REGIONS, regionOf, type Region } from "@/lib/catalog";
import {
  GENRES,
  MAX_FAVORITE_GENRES,
  SUGGESTION_COUNT,
} from "@/lib/onboarding-constants";
import { prisma } from "@/lib/prisma";

const GENRE_VALUES: readonly string[] = GENRES.map((g) => g.value);

/** Country name stored in `origin_country` when the main region is a single country. */
const REGION_ORIGIN_COUNTRY: Partial<Record<Region, string>> = {
  mx: "México",
  us: "Estados Unidos",
};

export type Preferences = {
  ui_language: "es" | "en";
  review_language: "es" | "en";
  origin_country: string | null;
  favorite_genres: string[];
  main_region: Region | null;
  home_city: string | null;
  onboarding_completed: boolean;
};

const PREFERENCE_FIELDS = [
  "ui_language",
  "review_language",
  "favorite_genres",
  "main_region",
  "home_city",
  "onboarding_completed",
] as const;

function langField(body: Record<string, unknown>, key: string): "es" | "en" | undefined {
  const v = body[key];
  if (v === undefined) return undefined;
  if (v !== "es" && v !== "en") throw new HttpError(400, `"${key}" must be "es" or "en".`);
  return v;
}

/** Validates a partial preferences payload (every field optional). */
export function validatePreferences(body: Record<string, unknown>) {
  rejectUnknownKeys(body, PREFERENCE_FIELDS);

  let favorite_genres: string[] | undefined;
  if (body.favorite_genres !== undefined) {
    const g = body.favorite_genres;
    if (!Array.isArray(g) || g.length > MAX_FAVORITE_GENRES) {
      throw new HttpError(
        400,
        `"favorite_genres" must be an array of at most ${MAX_FAVORITE_GENRES} genres.`,
      );
    }
    if (!g.every((x) => typeof x === "string" && GENRE_VALUES.includes(x))) {
      throw new HttpError(400, `"favorite_genres" contains an unknown genre.`);
    }
    favorite_genres = [...new Set(g as string[])];
  }

  let main_region: Region | null | undefined;
  if (body.main_region !== undefined) {
    const r = body.main_region;
    if (r !== null && !REGIONS.includes(r as Region)) {
      throw new HttpError(400, `"main_region" must be one of: ${REGIONS.join(", ")}, or null.`);
    }
    main_region = r as Region | null;
  }

  const completed = body.onboarding_completed;
  if (completed !== undefined && completed !== true) {
    throw new HttpError(400, `"onboarding_completed" can only be set to true.`);
  }

  return {
    ui_language: langField(body, "ui_language"),
    review_language: langField(body, "review_language"),
    favorite_genres,
    main_region,
    home_city: str(body, "home_city", { max: 100, nullable: true }),
    onboarding_completed: completed === true,
  };
}

export function originCountryFor(region: Region | null | undefined): string | undefined {
  return region ? REGION_ORIGIN_COUNTRY[region] : undefined;
}

type UserPrefsRow = {
  ui_language: "es" | "en";
  review_language: "es" | "en";
  origin_country: string | null;
  favorite_genres: string[];
  main_region: Region | null;
  home_city: string | null;
  onboarding_completed_at: Date | null;
};

export function toPreferences(u: UserPrefsRow): Preferences {
  return {
    ui_language: u.ui_language,
    review_language: u.review_language,
    origin_country: u.origin_country,
    favorite_genres: u.favorite_genres,
    main_region: u.main_region,
    home_city: u.home_city,
    onboarding_completed: u.onboarding_completed_at !== null,
  };
}

export type Suggestion = {
  id: number;
  play_id: number;
  title_es: string;
  title_en: string;
  genre: string;
  city: string;
  country: string;
  region: Region;
  theater_name: string | null;
  start_date: string | null;
  end_date: string | null;
};

/**
 * Picks `SUGGESTION_COUNT` productions running now, ranked by closeness to the
 * user (same city > same region > anywhere) and then by favourite-genre match.
 * Productions already in the user's diary or wishlist are excluded.
 */
export async function getSuggestions(
  user: {
    id: number;
    cognito_sub: string;
    favorite_genres: string[];
    main_region: Region | null;
    home_city: string | null;
  }
): Promise<Suggestion[]> {
  const now = new Date();
  const [seen, wished] = await Promise.all([
    prisma.diaryEntry.findMany({
      where: { user_sub: user.cognito_sub },
      select: { production_id: true },
    }),
    prisma.listItem.findMany({
      where: { list: { user_id: user.id, is_wishlist: true } },
      select: { production_id: true },
    }),
  ]);
  const exclude = [...new Set([...seen, ...wished].map((x) => x.production_id))];

  const rows = await prisma.production.findMany({
    where: {
      approval_status: "approved",
      id: { notIn: exclude },
      AND: [
        { OR: [{ start_date: { not: null } }, { end_date: { not: null } }] },
        { OR: [{ start_date: null }, { start_date: { lte: now } }] },
        { OR: [{ end_date: null }, { end_date: { gte: now } }] },
      ],
    },
    include: { play: true, theater: true },
    orderBy: [{ start_date: "asc" }, { id: "asc" }],
    take: 200,
  });

  const city = user.home_city?.trim().toLowerCase() ?? null;
  const genres = new Set(user.favorite_genres.map((g) => g.toLowerCase()));
  const score = (p: (typeof rows)[number]) => {
    let s = 0;
    if (city && p.city.trim().toLowerCase() === city) s += 4;
    if (user.main_region && regionOf(p.country) === user.main_region) s += 2;
    if (genres.has(p.play.genre.toLowerCase())) s += 1;
    return s;
  };

  return rows
    .map((p) => ({ p, s: score(p) }))
    .sort((a, b) => b.s - a.s || a.p.id - b.p.id)
    .slice(0, SUGGESTION_COUNT)
    .map(({ p }) => ({
      id: p.id,
      play_id: p.play_id,
      title_es: p.play.title_es,
      title_en: p.play.title_en,
      genre: p.play.genre,
      city: p.city,
      country: p.country,
      region: regionOf(p.country),
      theater_name: p.theater?.name ?? null,
      start_date: p.start_date?.toISOString() ?? null,
      end_date: p.end_date?.toISOString() ?? null,
    }));
}
