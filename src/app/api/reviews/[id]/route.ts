/**
 * PUT /api/reviews/[id]
 *   Partial update of one of the caller's own reviews. If `categories` is
 *   sent, it replaces the review's category scores. Sets `edited_at`, which
 *   the UI shows as an "edited" label.
 *
 * DELETE /api/reviews/[id]
 *   Deletes one of the caller's own reviews (204).
 *
 * Reviews belonging to other users return 404 so their existence is not leaked.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { getAuthors, toPublicReview, validateReview } from "@/lib/review-validation";
import { prisma } from "@/lib/prisma";
import { getVoteCounts } from "@/lib/review-votes";

async function findOwned(id: number, userSub: string) {
  const review = await prisma.review.findUnique({ where: { id }, select: { user_sub: true } });
  if (!review || review.user_sub !== userSub) throw new HttpError(404, "Review not found.");
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request);
    const id = parseId((await ctx.params).id);
    const { fields, categories } = validateReview(await readJsonObject(request), true);
    await findOwned(id, user.sub);

    const review = await prisma.$transaction(async (tx) => {
      if (categories) {
        await tx.reviewCategory.deleteMany({ where: { review_id: id } });
        await tx.reviewCategory.createMany({
          data: categories.map((c) => ({ ...c, review_id: id })),
        });
      }
      return tx.review.update({
        where: { id },
        data: { ...fields, edited_at: new Date() },
        include: { categories: { orderBy: { id: "asc" } }, _count: { select: { likes: true } } },
      });
    });
    const author = (await getAuthors([user.sub])).get(user.sub) ?? null;
    const votes = (await getVoteCounts([id])).get(id);
    return Response.json(toPublicReview(review, user.sub, author, votes));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request);
    const id = parseId((await ctx.params).id);
    await findOwned(id, user.sub);
    await prisma.review.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
