/**
 * PATCH /api/admin/daily-question/[id]
 *   Admin only. Body: { question, options: { key?, label }[] (2-6), correct_index?: number | null }.
 *   Replaces the question text, options and correct answer. The language cannot change.
 *   Options sent with their existing `key` keep it, so answers already given stay valid.
 *   400 invalid body or unknown option key; 404 unknown question;
 *   409 an option that already has answers was removed.
 *   200 -> AdminDailyQuestionDto.
 */
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { parseOptions } from "@/lib/daily";
import { toAdminQuestionDto, validateDailyQuestionEdit } from "@/lib/daily-admin";
import { prisma } from "@/lib/prisma";

export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireRole(request, "admin");
    const id = parseId((await ctx.params).id);
    const body = await readJsonObject(request);

    const current = await prisma.dailyQuestion.findUnique({
      where: { id },
      select: { options: true },
    });
    if (!current) throw new HttpError(404, "Question not found.");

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
      select: {
        id: true,
        language: true,
        question: true,
        options: true,
        correct_answer: true,
        fecha_creacion: true,
        _count: { select: { answers: true } },
      },
    });
    return Response.json(toAdminQuestionDto(updated));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
