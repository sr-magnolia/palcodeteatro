/**
 * Validation and helpers for review payloads (Requirement 3).
 */

import type { Prisma } from "../../generated/prisma/client";
import { regionOf } from "@/lib/catalog";
import { HttpError, definedOnly, int, rejectUnknownKeys, str } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { voteKindOf, type VoteCounts } from "@/lib/review-votes";

import {
  REVIEW_CATEGORIES,
  REVIEW_LANGUAGES,
  TEMPLATE_ROLES,
  type ReviewCategoryValue,
  type ReviewLanguageValue,
} from "@/lib/review-constants";

export { REVIEW_CATEGORIES, REVIEW_LANGUAGES, TEMPLATE_ROLES };
export type { ReviewCategoryValue, ReviewLanguageValue };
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
  /** The viewer's own vote row, when it was requested. */
  likes?: { value?: number }[];
};

/** Strips the author sub, converts Decimal to number and flattens like data. */
export function toPublicReview<T extends ReviewRow>(
  review: T,
  viewerSub?: string | null,
  author?: ReviewAuthor | null,
  votes?: VoteCounts
) {
  // _count is dropped on purpose: it counts likes and dislikes together.
  const { likes, _count, ...rest } = review;
  const my_vote = viewerSub ? voteKindOf(likes?.[0]?.value ?? (likes?.length ? 1 : null)) : null;
  return {
    ...rest,
    user_sub: undefined,
    overall_score:
      review.overall_score == null
        ? null
        : typeof review.overall_score === "number"
          ? review.overall_score
          : review.overall_score.toNumber(),
    like_count: votes?.like_count ?? 0,
    dislike_count: votes?.dislike_count ?? 0,
    my_vote,
    liked_by_me: my_vote === "like",
    is_mine: viewerSub ? review.user_sub === viewerSub : false,
    author: author ?? null,
  };
}

export type ReviewAuthor = { username: string | null; display_name: string };

/** Public author info (display name and handle) per Cognito sub; unknown subs are omitted. */
export async function getAuthors(subs: string[]): Promise<Map<string, ReviewAuthor>> {
  const unique = [...new Set(subs)];
  if (unique.length === 0) return new Map();
  const rows = await prisma.user.findMany({
    where: { cognito_sub: { in: unique } },
    select: { cognito_sub: true, username: true, display_name: true },
  });
  return new Map(
    rows.map((u) => [u.cognito_sub, { username: u.username, display_name: u.display_name }])
  );
}

/** Throws 409 if the user already reviewed the production (one review per user and production). */
export async function assertNoExistingReview(userSub: string, productionId: number) {
  const existing = await prisma.review.findUnique({
    where: { user_sub_production_id: { user_sub: userSub, production_id: productionId } },
    select: { id: true },
  });
  if (existing) {
    throw new HttpError(409, "You have already reviewed this production. Edit your review instead.");
  }
}
