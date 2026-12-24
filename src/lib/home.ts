/**
 * Personalised home page (Requirement 5.1): popular productions this week,
 * upcoming premieres in the user's region and recent activity of followed users.
 *
 * The user's region is `main_region` (onboarding) or, failing that, derived
 * from `origin_country`. Anonymous users (or users without a region) get
 * region-agnostic content and no followed activity.
 */

import type { Prisma } from "../../generated/prisma/client";
import { REGION_COUNTRIES, regionOf, type Region } from "@/lib/catalog";
import { getFeed, type FeedItem } from "@/lib/feed";
import { playPhotoUrl } from "@/lib/play-photo";
import { prisma } from "@/lib/prisma";

export const POPULAR_WINDOW_DAYS = 7;
export const UPCOMING_WINDOW_DAYS = 30;
export const HOME_SECTION_SIZE = 8;
export const HOME_ACTIVITY_SIZE = 6;

export type HomeProduction = {
  id: number;
  play_id: number;
  title_es: string;
  title_en: string;
  city: string;
  country: string;
  region: Region;
  start_date: string | null;
  end_date: string | null;
  /** Reviews + diary entries logged in the popularity window (popular section only). */
  activity?: number;
  /** Short-lived pre-signed URL of the play poster. */
  photo_url?: string | null;
};

export type HomeActivityItem = Extract<FeedItem, { type: "diary" | "review" }>;

export type HomeData = {
  region: Region | null;
  popular: HomeProduction[];
  upcoming: HomeProduction[];
  /** null = anonymous visitor. */
  following: HomeActivityItem[] | null;
};

type UserLike = {
  id: number;
  main_region: Region | null;
  origin_country: string | null;
};

export function userRegion(user: Pick<UserLike, "main_region" | "origin_country">): Region | null {
  if (user.main_region) return user.main_region;
  const country = user.origin_country?.trim();
  return country ? regionOf(country) : null;
}

function countryIs(region: "mx" | "us"): Prisma.ProductionWhereInput[] {
  return REGION_COUNTRIES[region].map((c) => ({ country: { equals: c, mode: "insensitive" } }));
}

function regionWhere(region: Region): Prisma.ProductionWhereInput {
  if (region === "intl") return { NOT: [...countryIs("mx"), ...countryIs("us")] };
  return { OR: countryIs(region) };
}

export const productionSelect = {
  id: true,
  play_id: true,
  city: true,
  country: true,
  start_date: true,
  end_date: true,
  play: { select: { title_es: true, title_en: true, photo_key: true } },
} as const;

type ProductionRow = Prisma.ProductionGetPayload<{ select: typeof productionSelect }>;

export function toHomeProduction(p: ProductionRow, activity?: number): HomeProduction {
  return {
    id: p.id,
    play_id: p.play_id,
    title_es: p.play.title_es,
    title_en: p.play.title_en,
    city: p.city,
    country: p.country,
    region: regionOf(p.country),
    start_date: p.start_date?.toISOString() ?? null,
    end_date: p.end_date?.toISOString() ?? null,
    ...(activity === undefined ? {} : { activity }),
  };
}

/** Adds the pre-signed poster URL of each production's play. */
async function withPosters(
  rows: { item: HomeProduction; photoKey: string | null }[],
): Promise<HomeProduction[]> {
  return Promise.all(
    rows.map(async ({ item, photoKey }) => ({ ...item, photo_url: await playPhotoUrl(photoKey) })),
  );
}

/** Productions with the most reviews + diary entries in the last 7 days. */
export async function getPopularThisWeek(
  region: Region | null,
  now: Date = new Date(),
): Promise<HomeProduction[]> {
  const since = new Date(now.getTime() - POPULAR_WINDOW_DAYS * 86_400_000);
  const [reviews, diary] = await Promise.all([
    prisma.review.groupBy({
      by: ["production_id"],
      where: { is_hidden: false, created_at: { gte: since } },
      _count: { _all: true },
    }),
    prisma.diaryEntry.groupBy({
      by: ["production_id"],
      where: { created_at: { gte: since } },
      _count: { _all: true },
    }),
  ]);

  const activity = new Map<number, number>();
  for (const g of [...reviews, ...diary]) {
    activity.set(g.production_id, (activity.get(g.production_id) ?? 0) + g._count._all);
  }
  if (activity.size === 0) return [];

  const rows = await prisma.production.findMany({
    where: { id: { in: [...activity.keys()] }, approval_status: "approved" },
    select: productionSelect,
  });

  const sorted = rows
    .map((p) => ({ item: toHomeProduction(p, activity.get(p.id) ?? 0), photoKey: p.play.photo_key }))
    .sort(({ item: a }, { item: b }) => {
      // Most activity first; ties go to the user's region, then to the lowest id.
      const byActivity = (b.activity ?? 0) - (a.activity ?? 0);
      if (byActivity !== 0) return byActivity;
      if (region) {
        const byRegion = Number(b.region === region) - Number(a.region === region);
        if (byRegion !== 0) return byRegion;
      }
      return a.id - b.id;
    })
    .slice(0, HOME_SECTION_SIZE);
  return withPosters(sorted);
}

/** Approved productions opening within the next 30 days (in `region` when known). */
export async function getUpcomingPremieres(
  region: Region | null,
  now: Date = new Date(),
): Promise<HomeProduction[]> {
  const until = new Date(now.getTime() + UPCOMING_WINDOW_DAYS * 86_400_000);
  const rows = await prisma.production.findMany({
    where: {
      approval_status: "approved",
      start_date: { gt: now, lte: until },
      ...(region ? regionWhere(region) : {}),
    },
    select: productionSelect,
    orderBy: [{ start_date: "asc" }, { id: "asc" }],
    take: HOME_SECTION_SIZE,
  });
  return withPosters(rows.map((p) => ({ item: toHomeProduction(p), photoKey: p.play.photo_key })));
}

/** Latest reviews and viewed performances of the users `userId` follows. */
export async function getFollowingActivity(userId: number): Promise<HomeActivityItem[]> {
  const { data } = await getFeed(userId, { limit: HOME_ACTIVITY_SIZE * 3 });
  return data
    .filter((i): i is HomeActivityItem => i.type === "diary" || i.type === "review")
    .slice(0, HOME_ACTIVITY_SIZE);
}

export async function getHomeData(user: UserLike | null): Promise<HomeData> {
  const region = user ? userRegion(user) : null;
  const [popular, upcoming, following] = await Promise.all([
    getPopularThisWeek(region),
    getUpcomingPremieres(region),
    user ? getFollowingActivity(user.id) : Promise.resolve(null),
  ]);
  return { region, popular, upcoming, following };
}
