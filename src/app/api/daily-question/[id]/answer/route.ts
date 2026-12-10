/**
 * POST /api/daily-question/[id]/answer
 *
 * Body: { answer: string } (an option key). One answer per user and question.
 * Counts as activity for the weekly streak.
 * Response 201: { question: DailyQuestionPayload, streak: { current, active_this_week } }
 * 404 unknown question, 400 invalid option, 409 already answered.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import {
  HttpError,
  errorResponse,
  parseId,
  readJsonObject,
  rejectUnknownKeys,
  str,
} from "@/lib/api";
import { buildQuestionPayload, isValidOptionKey } from "@/lib/daily";
import { prisma } from "@/lib/prisma";
import { recordActivityForUserId } from "@/lib/streak";
import { ensureUser } from "@/lib/users";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const caller = await requireAuth(request);
    const id = parseId((await ctx.params).id);
    const body = await readJsonObject(request);
    rejectUnknownKeys(body, ["answer"]);
    const answer = str(body, "answer", { required: true, max: 50 }) as string;

    const question = await prisma.dailyQuestion.findUnique({ where: { id } });
    if (!question) throw new HttpError(404, "Question not found.");
    if (!isValidOptionKey(question, answer)) {
      throw new HttpError(400, `"answer" is not a valid option for this question.`);
    }

    const user = await ensureUser(caller);
    try {
      await prisma.dailyAnswer.create({
        data: { user_id: user.id, question_id: id, answer },
      });
    } catch (err) {
      if ((err as { code?: string }).code === "P2002") {
        throw new HttpError(409, "You already answered this question.");
      }
      throw err;
    }

    const [payload, streak] = await Promise.all([
      buildQuestionPayload(question, user.id),
      recordActivityForUserId(user.id),
    ]);
    return Response.json({ question: payload, streak }, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
