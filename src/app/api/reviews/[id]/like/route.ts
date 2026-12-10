/**
 * POST /api/reviews/[id]/like
 *   Toggles the caller's like on another user's review.
 *   Returns { liked, like_count }.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request);
    const id = parseId((await ctx.params).id);

    const review = await prisma.review.findUnique({ where: { id }, select: { user_sub: true } });
    if (!review) throw new HttpError(404, "Review not found.");
    if (review.user_sub === user.sub) throw new HttpError(422, "You cannot like your own review.");

    const key = { user_sub_review_id: { user_sub: user.sub, review_id: id } };
    const liked = await prisma.$transaction(async (tx) => {
      const existing = await tx.reviewLike.findUnique({ where: key });
      if (existing) {
        await tx.reviewLike.delete({ where: key });
        return false;
      }
      await tx.reviewLike.create({ data: { user_sub: user.sub, review_id: id } });
      return true;
    });

    const like_count = await prisma.reviewLike.count({ where: { review_id: id } });
    return Response.json({ liked, like_count });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
