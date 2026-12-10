/**
 * GET /api/daily-question
 *
 * Public. Today's question with aggregated community results (counts and
 * percentages per option). When the caller is authenticated, `my_answer`
 * holds the option key they chose (or null).
 * Response: DailyQuestionPayload, or 404 if no question has been published yet.
 */

import { authErrorResponse, getCurrentUser } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { buildQuestionPayload, findCurrentQuestion } from "@/lib/daily";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const question = await findCurrentQuestion();
    if (!question) throw new HttpError(404, "No daily question available.");

    const viewer = await getCurrentUser(request);
    const row = viewer
      ? await prisma.user.findUnique({ where: { cognito_sub: viewer.sub }, select: { id: true } })
      : null;
    return Response.json(await buildQuestionPayload(question, row?.id ?? null));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
