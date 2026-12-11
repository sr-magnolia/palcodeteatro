/**
 * POST /api/reviews/[id]/report  { reason? }
 *   Authenticated. Reports a visible review (one report per user and review;
 *   repeat calls are idempotent). Own reviews cannot be reported. Response 204.
 */
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject, rejectUnknownKeys } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request);
    const id = parseId((await ctx.params).id);
    // The body is optional; when present it must be a JSON object.
    const hasBody = (request.headers.get("content-length") ?? "0") !== "0";
    const body = hasBody ? await readJsonObject(request) : {};
    rejectUnknownKeys(body, ["reason"]);
    let reason: string | null = null;
    if (body.reason != null) {
      if (typeof body.reason !== "string" || body.reason.length > 500) {
        throw new HttpError(400, `"reason" must be a string of at most 500 characters.`);
      }
      reason = body.reason.trim() || null;
    }

    const review = await prisma.review.findUnique({
      where: { id },
      select: { user_sub: true, is_hidden: true },
    });
    if (!review || review.is_hidden) throw new HttpError(404, "Review not found.");
    if (review.user_sub === user.sub) throw new HttpError(409, "You cannot report your own review.");

    await prisma.reviewReport.upsert({
      where: { review_id_reporter_sub: { review_id: id, reporter_sub: user.sub } },
      create: { review_id: id, reporter_sub: user.sub, reason },
      update: {},
    });
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
