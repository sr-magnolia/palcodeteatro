/**
 * PATCH /api/admin/daily-question/[id]
 *   Admins and verified producers, and only for questions they uploaded
 *   (`created_by`); anyone else gets 403, including for questions with no
 *   recorded author. Body: { question, options: { key?, label }[] (2-6),
 *   correct_index?: number | null }.
 *   Replaces the question text, options and correct answer. The language cannot change.
 *   Options sent with their existing `key` keep it, so answers already given stay valid.
 *   400 invalid body or unknown option key; 403 not the author; 404 unknown question;
 *   409 an option that already has answers was removed.
 *   200 -> AdminDailyQuestionDto.
 */
import { AuthError, authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { parseOptions } from "@/lib/daily";
import {
  ADMIN_QUESTION_SELECT,
  isQuestionAuthor,
  toAdminQuestionDto,
  validateDailyQuestionEdit,
} from "@/lib/daily-admin";
import { prisma } from "@/lib/prisma";
import { requireProductionWriter } from "@/lib/production-access";
import { ensureUser } from "@/lib/users";

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { user: caller } = await requireProductionWriter(request);
    const id = parseId((await ctx.params).id);
    const body = await readJsonObject(request);

    const current = await prisma.dailyQuestion.findUnique({
      where: { id },
      select: { options: true, created_by: true },
    });
    if (!current) throw new HttpError(404, "Question not found.");

    const user = await ensureUser(caller);
    if (!isQuestionAuthor(current, user.id)) {
      throw new AuthError(403, "You can only edit questions you uploaded.");
    }

    const oldKeys = new Set(parseOptions(current.options).map((o) => o.key));
    const data = validateDailyQuestionEdit(body, oldKeys);

    const newKeys = new Set(data.options.map((o) => o.key));
    const removed = [...oldKeys].filter((k) => !newKeys.has(k));
    if (removed.length > 0) {
      const used = await prisma.dailyAnswer.count({
        where: { question_id: id, answer: { in: removed } },
      });
      if (used > 0) {
        throw new HttpError(409, "Cannot remove an option that already has answers.");
      }
    }

    const updated = await prisma.dailyQuestion.update({
      where: { id },
      data,
      select: ADMIN_QUESTION_SELECT,
    });
    return Response.json(toAdminQuestionDto(updated, user.id));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
