/**
 * GET /api/reviews/mine?productionId=X
 *
 * Authenticated. Returns `{ data: review | null }` with the caller's own review
 * of the production (including a hidden one, since it still blocks a new
 * review), so the UI can offer editing instead of creating a second review.
 */
import type { NextRequest } from "next/server";
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import { getAuthors, toPublicReview } from "@/lib/review-validation";
import { prisma } from "@/lib/prisma";
import { getVoteCounts } from "@/lib/review-votes";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const productionId = parseId(request.nextUrl.searchParams.get("productionId"), "productionId");
    const review = await prisma.review.findUnique({
      where: { user_sub_production_id: { user_sub: user.sub, production_id: productionId } },
      include: { categories: { orderBy: { id: "asc" } }, _count: { select: { likes: true } } },
    });
    if (!review) return Response.json({ data: null });
    const author = (await getAuthors([user.sub])).get(user.sub) ?? null;
    const votes = (await getVoteCounts([review.id])).get(review.id);
    return Response.json({ data: toPublicReview(review, user.sub, author, votes) });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
