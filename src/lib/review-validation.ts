/**
 * Validation and helpers for review payloads (Requirement 3).
 */

import type { Prisma } from "../../generated/prisma/client";
import { regionOf } from "@/lib/catalog";
import { HttpError, definedOnly, int, rejectUnknownKeys, str } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export const REVIEW_LANGUAGES = ["es", "en"] as const;
export const TEMPLATE_ROLES = ["spectator", "artist", "producer"] as const;
export const REVIEW_CATEGORIES = [
  "text",
  "performance",
  "direction",
  "scenography",
  "costume",
  "lighting",
  "sound",
] as const;

export type ReviewLanguageValue = (typeof REVIEW_LANGUAGES)[number];
export type ReviewCategoryValue = (typeof REVIEW_CATEGORIES)[number];
export type CategoryScore = { category: ReviewCategoryValue; score: number | null };

const CREATE_FIELDS = [
  "production_id",
  "diary_entry_id",
  "overall_score",
  "categories",
  "review_text",
  "review_language",
  "has_spoiler",
  "template_role",
] as const;

// production_id and diary_entry_id cannot change once a review exists.
const UPDATE_FIELDS = CREATE_FIELDS.filter((f) => f !== "production_id" && f !== "diary_entry_id");

function overallScore(body: Record<string, unknown>): number | null | undefined {
  const v = body.overall_score;
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0.5 || v > 5 || (v * 2) % 1 !== 0) {
    throw new HttpError(400, `"overall_score" must be a number between 0.5 and 5 in steps of 0.5.`);
  }
  return v;
}

function enumValue<T extends string>(
  body: Record<string, unknown>,
  key: string,
  allowed: readonly T[],
  opts: { required?: boolean; nullable?: boolean }
): T | null | undefined {
  const v = body[key];
  if (v === undefined) {
    if (opts.required) throw new HttpError(400, `"${key}" is required.`);
    return undefined;
  }
  if (v === null && opts.nullable) return null;
  if (typeof v !== "string" || !(allowed as readonly string[]).includes(v)) {
    throw new HttpError(400, `"${key}" must be one of: ${allowed.join(", ")}.`);
  }
  return v as T;
}

/**
 * `categories` is an object keyed by category name. A value of 1-5 is a score;
 * `null` means "no opino" and is stored as score = NULL.
 */
function categories(body: Record<string, unknown>): CategoryScore[] | undefined {
  const v = body.categories;
  if (v === undefined) return undefined;
  if (typeof v !== "object" || v === null || Array.isArray(v)) {
    throw new HttpError(400, `"categories" must be an object keyed by category name.`);
  }
  const obj = v as Record<string, unknown>;
  rejectUnknownKeys(obj, REVIEW_CATEGORIES);
  return REVIEW_CATEGORIES.filter((c) => obj[c] !== undefined).map((category) => ({
    category,
    score: int(obj, category, { min: 1, max: 5, nullable: true }) as number | null,
  }));
}

export function validateReview(body: Record<string, unknown>, partial: boolean) {
  rejectUnknownKeys(body, partial ? UPDATE_FIELDS : CREATE_FIELDS);
  const req = !partial;

  let has_spoiler: boolean | undefined;
  if (body.has_spoiler !== undefined) {
    if (typeof body.has_spoiler !== "boolean") {
      throw new HttpError(400, `"has_spoiler" must be a boolean.`);
    }
    has_spoiler = body.has_spoiler;
  }

  const fields = definedOnly({
    production_id: int(body, "production_id", { required: req, min: 1, max: 2147483647 }) as
      number | undefined,
    diary_entry_id: int(body, "diary_entry_id", { min: 1, max: 2147483647, nullable: true }),
    overall_score: overallScore(body),
    review_text: str(body, "review_text", { max: 10000, nullable: true }),
    review_language: enumValue(body, "review_language", REVIEW_LANGUAGES, {
      required: req,
    }) as ReviewLanguageValue | undefined,
    has_spoiler,
    template_role: enumValue(body, "template_role", TEMPLATE_ROLES, { nullable: true }),
  });
  return { fields, categories: categories(body) };
}

/** Region tag of a review, derived from the production's country. */
export const regionTagOf = regionOf;

/** Throws 400 if the production or the diary entry reference is invalid. */
export async function resolveReviewReferences(
  userSub: string,
  productionId: number,
  diaryEntryId: number | null | undefined
) {
  const production = await prisma.production.findUnique({
    where: { id: productionId },
    select: { id: true, country: true },
  });
  if (!production) {
    throw new HttpError(400, `"production_id" does not reference an existing production.`);
  }
  if (diaryEntryId != null) {
    const entry = await prisma.diaryEntry.findUnique({
      where: { id: diaryEntryId },
      select: { user_sub: true, production_id: true },
    });
    if (!entry || entry.user_sub !== userSub || entry.production_id !== productionId) {
      throw new HttpError(
        400,
        `"diary_entry_id" must reference one of your diary entries for this production.`
      );
    }
  }
  return production;
}

/**
 * Average score per category for the reviews matching `where`. Categories with
 * score = NULL ("no opino") are excluded from both the average and the count.
 */
export async function getCategoryAverages(where: Prisma.ReviewWhereInput) {
  const rows = await prisma.reviewCategory.groupBy({
    by: ["category"],
    where: { score: { not: null }, review: where },
    _avg: { score: true },
    _count: { score: true },
  });
  const byCategory = new Map(rows.map((r) => [r.category, r]));
  return REVIEW_CATEGORIES.map((category) => {
    const r = byCategory.get(category);
    return {
      category,
      average: r?._avg.score != null ? Math.round(r._avg.score * 100) / 100 : null,
      count: r?._count.score ?? 0,
    };
  });
}

type ReviewRow = {
  user_sub: string;
  overall_score: { toNumber(): number } | number | null;
  categories?: { category: string; score: number | null }[];
  _count?: { likes: number };
  likes?: unknown[];
};

/** Strips the author sub, converts Decimal to number and flattens like data. */
export function toPublicReview<T extends ReviewRow>(review: T, viewerSub?: string | null) {
  const { likes, _count, ...rest } = review;
  return {
    ...rest,
    user_sub: undefined,
    overall_score:
      review.overall_score == null
        ? null
        : typeof review.overall_score === "number"
          ? review.overall_score
          : review.overall_score.toNumber(),
    like_count: _count?.likes ?? 0,
    liked_by_me: viewerSub ? (likes?.length ?? 0) > 0 : false,
    is_mine: viewerSub ? review.user_sub === viewerSub : false,
  };
}
