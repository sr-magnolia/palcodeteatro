/**
 * "De viaje" section (Requirement 5.3): productions currently running in
 * cities outside the user's origin country, optionally narrowed to a
 * destination city or country typed by the user (e.g. "Nueva York").
 */

import type { Prisma } from "../../generated/prisma/client";
import { REGION_COUNTRIES } from "@/lib/catalog";
import { toHomeProduction, productionSelect, type HomeProduction } from "@/lib/home";
import { playPhotoUrl } from "@/lib/play-photo";
import { prisma } from "@/lib/prisma";

export const TRAVEL_PAGE_SIZE = 24;
export const MAX_DESTINATION_LENGTH = 80;

/** Groups of equivalent spellings (any language/accent/code) of a place. */
const PLACE_ALIASES: readonly (readonly string[])[] = [
  REGION_COUNTRIES.mx,
  REGION_COUNTRIES.us,
  ["gb", "uk", "united kingdom", "reino unido", "inglaterra", "england", "great britain"],
  ["fr", "france", "francia"],
  ["ie", "ireland", "irlanda"],
  ["es", "spain", "españa"],
  ["de", "germany", "alemania"],
  ["it", "italy", "italia"],
  ["ar", "argentina"],
  ["new york", "nueva york", "nyc", "new york city", "nueva york city"],
  ["london", "londres"],
  ["paris", "parís"],
  ["mexico city", "ciudad de méxico", "ciudad de mexico", "cdmx"],
  ["madrid"],
];

function norm(value: string): string {
  return value.trim().toLowerCase();
}

/** The typed place plus every known equivalent spelling, lowercase and deduplicated. */
export function expandPlace(input: string): string[] {
  const q = norm(input);
  if (!q) return [];
  const terms = new Set<string>([q]);
  for (const group of PLACE_ALIASES) {
    if (group.includes(q)) group.forEach((g) => terms.add(g));
  }
  return [...terms];
}

/** Matches productions whose city or country is the typed place. */
function inPlace(input: string): Prisma.ProductionWhereInput {
  const terms = expandPlace(input);
  return {
    OR: terms.flatMap((t): Prisma.ProductionWhereInput[] => [
      { city: { contains: t, mode: "insensitive" } },
      { country: { equals: t, mode: "insensitive" } },
    ]),
  };
}

/** Matches productions running today (dated productions only, like /api/productions). */
function runningNow(now: Date): Prisma.ProductionWhereInput[] {
  return [
    { OR: [{ start_date: { not: null } }, { end_date: { not: null } }] },
    { OR: [{ start_date: null }, { start_date: { lte: now } }] },
    { OR: [{ end_date: null }, { end_date: { gte: now } }] },
  ];
}

export type TravelData = {
  /** The user's origin country (null = anonymous or not set). */
  origin_country: string | null;
  /** Destination typed by the user, trimmed (null = none). */
  destination: string | null;
  data: HomeProduction[];
  total: number;
};

/**
 * Productions now running outside `originCountry`. When `destination` is
 * given, only that city/country is searched (even if it is the home country,
 * since the user asked for it explicitly).
 */
export async function getTravelBillboard(
  originCountry: string | null,
  destination: string | null,
  now: Date = new Date(),
): Promise<TravelData> {
  const origin = originCountry?.trim() || null;
  const dest = destination?.trim().slice(0, MAX_DESTINATION_LENGTH) || null;

  const and: Prisma.ProductionWhereInput[] = [
    { approval_status: "approved" },
    ...runningNow(now),
  ];
  if (dest) {
    and.push(inPlace(dest));
  } else if (origin) {
    and.push({
      NOT: expandPlace(origin).map((t) => ({ country: { equals: t, mode: "insensitive" } })),
    });
  }
  const where: Prisma.ProductionWhereInput = { AND: and };

  const [total, rows] = await Promise.all([
    prisma.production.count({ where }),
    prisma.production.findMany({
      where,
      select: productionSelect,
      orderBy: [{ start_date: "asc" }, { id: "asc" }],
      take: TRAVEL_PAGE_SIZE,
    }),
  ]);

  return {
    origin_country: origin,
    destination: dest,
    data: await Promise.all(
      rows.map(async (p) => ({
        ...toHomeProduction(p),
        photo_url: await playPhotoUrl(p.play.photo_key),
      })),
    ),
    total,
  };
}
