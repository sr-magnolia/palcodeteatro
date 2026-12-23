/**
 * GET /api/reviews?productionId=X&language=es|en
 *
 * Public. Reviews of a production, newest first, optionally filtered by
 * review language. Also returns per-category community averages for the same
 * filter; categories scored "no opino" (NULL) are excluded from them.
 * Query params (optional): page, pageSize (max 50).
 *
 * POST /api/reviews
 *
 * Creates a review for the authenticated user. Required: production_id,
 * review_language. Optional: overall_score (0.5-5), categories
 * ({ text: 4, sound: null, ... }; null = "no opino"), review_text,
 * has_spoiler, template_role, diary_entry_id.
 * Only one review per user and production: a second one returns 409 (use PUT
 * /api/reviews/[id] to edit the existing review).
 */

import type { NextRequest } from "next/server";
import { authErrorResponse, getCurrentUser, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import {
  REVIEW_LANGUAGES,
  assertNoExistingReview,
  getAuthors,
  getCategoryAverages,
  regionTagOf,
  resolveReviewReferences,
  toPublicReview,
  validateReview,
  type ReviewLanguageValue,
} from "@/lib/review-validation";
import { prisma } from "@/lib/prisma";
import { recordActivity } from "@/lib/streak";
import { getVoteCounts } from "@/lib/review-votes";

function intParam(sp: URLSearchParams, key: string, def: number, min: number, max: number) {
  const raw = sp.get(key);
  if (raw === null) return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `"${key}" must be an integer between ${min} and ${max}.`);
  }
  return n;
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const productionId = parseId(sp.get("productionId"), "productionId");
    const language = sp.get("language");
    if (language !== null && !(REVIEW_LANGUAGES as readonly string[]).includes(language)) {
      throw new HttpError(400, `"language" must be one of: ${REVIEW_LANGUAGES.join(", ")}.`);
    }
    const page = intParam(sp, "page", 1, 1, 100000);
    const pageSize = intParam(sp, "pageSize", 20, 1, 50);

    const viewer = await getCurrentUser(request);
    const where = {
      production_id: productionId,
      is_hidden: false,
      ...(language ? { review_language: language as ReviewLanguageValue } : {}),
    };

    const [total, reviews, categoryAverages] = await Promise.all([
      prisma.review.count({ where }),
      prisma.review.findMany({
        where,
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          categories: { orderBy: { id: "asc" } },
          _count: { select: { likes: true } },
          likes: viewer ? { where: { user_sub: viewer.sub }, select: { value: true } } : false,
        },
      }),
      getCategoryAverages(where),
    ]);

    const [authors, votes] = await Promise.all([
      getAuthors(reviews.map((r) => r.user_sub)),
      getVoteCounts(reviews.map((r) => r.id)),
    ]);
    const data = reviews.map((r) =>
      toPublicReview(r, viewer?.sub, authors.get(r.user_sub), votes.get(r.id))
    );
    return Response.json({ data, page, pageSize, total, category_averages: categoryAverages });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const { fields, categories } = validateReview(await readJsonObject(request), false);
    const production = await resolveReviewReferences(
      user.sub,
      fields.production_id!,
      fields.diary_entry_id
    );

    await assertNoExistingReview(user.sub, production.id);
    const review = await prisma.review.create({
      data: {
        user_sub: user.sub,
        production_id: production.id,
        diary_entry_id: fields.diary_entry_id,
        overall_score: fields.overall_score,
        review_text: fields.review_text,
        review_language: fields.review_language!,
        has_spoiler: fields.has_spoiler,
        template_role: fields.template_role,
        region_tag: regionTagOf(production.country),
        categories: categories ? { create: categories } : undefined,
      },
      include: { categories: { orderBy: { id: "asc" } }, _count: { select: { likes: true } } },
    });
    await recordActivity(user);
    const author = (await getAuthors([user.sub])).get(user.sub) ?? null;
    return Response.json(toPublicReview(review, user.sub, author), { status: 201 });
  } catch (err) {
    // Two concurrent POSTs can pass the check above; the unique index catches the loser.
    if ((err as { code?: string })?.code === "P2002") {
      return errorResponse(new HttpError(409, "You have already reviewed this production."));
    }
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
