/**
 * Validation for diary entry payloads (Requirement 2.1).
 */

import { HttpError, date, definedOnly, int, rejectUnknownKeys, str } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { CANONICAL_COUNTRY, FILTER_COUNTRY_KEYS, filterCountryOf } from "@/lib/catalog";

const DIARY_FIELDS = [
  "production_id",
  "seen_at",
  "seen_country",
  "seen_city",
  "theater_id",
  "seat_section",
  "seat_row",
  "seat_number",
  "private_note",
] as const;

/**
 * `simplified` is the onboarding history-import mode (Requirement 2.3): the
 * theater and the seat section are both optional.
 */
export function validateDiaryEntry(
  body: Record<string, unknown>,
  partial: boolean,
  opts: { simplified?: boolean } = {},
) {
  rejectUnknownKeys(body, DIARY_FIELDS);
  const req = !partial;

  const seen_at = date(body, "seen_at");
  if (req && !seen_at) throw new HttpError(400, `"seen_at" is required.`);
  if (seen_at === null) throw new HttpError(400, `"seen_at" cannot be null.`);

  const data = definedOnly({
    production_id: int(body, "production_id", { required: req, min: 1, max: 2147483647 }) as
      number | undefined,
    seen_at: seen_at ?? undefined,
    seen_country: str(body, "seen_country", { max: 100, nullable: true }),
    seen_city: str(body, "seen_city", { max: 100, nullable: true }),
    theater_id: int(body, "theater_id", { min: 1, max: 2147483647, nullable: true }),
    seat_section: str(body, "seat_section", { max: 50, nullable: true }),
    seat_row: str(body, "seat_row", { max: 20, nullable: true }),
    seat_number: str(body, "seat_number", { max: 20, nullable: true }),
    private_note: str(body, "private_note", { max: 5000, nullable: true }),
  });

  if (req && !opts.simplified && data.theater_id == null && data.seat_section == null) {
    throw new HttpError(400, `Either "theater_id" or "seat_section" is required.`);
  }
  return data;
}

/** Strips internal fields (owner sub, production creator sub) from a diary entry. */
export function toPublicEntry<
  T extends { user_sub: string; production?: { created_by_sub?: unknown } },
>(entry: T) {
  return {
    ...entry,
    user_sub: undefined,
    ...(entry.production ? { production: { ...entry.production, created_by_sub: undefined } } : {}),
  };
}

/** Throws 400 if the referenced production/theater do not exist. */
export async function assertDiaryReferencesExist(data: {
  production_id?: number;
  theater_id?: number | null;
}) {
  const [production, theater] = await Promise.all([
    data.production_id !== undefined
      ? prisma.production.findUnique({ where: { id: data.production_id }, select: { id: true } })
      : true,
    data.theater_id
      ? prisma.theater.findUnique({ where: { id: data.theater_id }, select: { id: true } })
      : true,
  ]);
  if (!production)
    throw new HttpError(400, `"production_id" does not reference an existing production.`);
  if (!theater) throw new HttpError(400, `"theater_id" does not reference an existing theater.`);
}

/**
 * Diary entries always point at a production. When the user saw a play that
 * has no production in the catalog yet, this returns the production of that
 * play in the given city/country, creating it as "pending" (so it stays out of
 * the public catalog until an admin reviews it). `created_by_sub` is the user,
 * which lets them open the production page and review it later.
 */
export async function resolvePlayProduction(
  userSub: string,
  playId: number,
  country: string,
  city: string,
): Promise<number> {
  const play = await prisma.play.findUnique({ where: { id: playId }, select: { id: true } });
  if (!play) throw new HttpError(400, `"play_id" does not reference an existing play.`);
  const existing = await prisma.production.findFirst({
    where: {
      play_id: playId,
      country: { equals: country, mode: "insensitive" },
      city: { equals: city, mode: "insensitive" },
      OR: [{ approval_status: "approved" }, { created_by_sub: userSub }],
    },
    orderBy: [{ approval_status: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  if (existing) return existing.id;
  const created = await prisma.production.create({
    data: {
      play_id: playId,
      country,
      city,
      language: country === CANONICAL_COUNTRY.mx ? "es" : "en",
      approval_status: "pending",
      created_by_sub: userSub,
    },
    select: { id: true },
  });
  return created.id;
}

/** Normalizes a supported country (mx | us | uk, any known spelling) to its stored name. */
export function supportedCountryName(value: unknown): string {
  const key = typeof value === "string" ? filterCountryOf(value) : null;
  if (!key) {
    throw new HttpError(400, `"seen_country" must be one of: ${FILTER_COUNTRY_KEYS.join(", ")}.`);
  }
  return CANONICAL_COUNTRY[key];
}