/**
 * POST /api/reviews/[id]/like
 *   Toggles the caller's like on another user's review (a dislike becomes a like).
 *   Returns { my_vote, liked, like_count, dislike_count }.
 */
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import { castVote } from "@/lib/review-votes";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request);
    const id = parseId((await ctx.params).id);
    return Response.json(await castVote(user.sub, id, "like"));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
