/**
 * GET /api/admin/daily-question?language=es|en
 *   Admin only. Every question in the pool (optionally one language), newest first,
 *   with how many answers each has. Response: { data: AdminDailyQuestionDto[] }.
 *
 * POST /api/admin/daily-question
 *   Admin only. Body: { language: "es"|"en", question, options: { label }[] (2-6),
 *   correct_index?: number | null }. Adds the question to the pool; the daily
 *   question is picked at random from it. 201 -> AdminDailyQuestionDto.
 */
import type { NextRequest } from "next/server";
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { toAdminQuestionDto, validateNewDailyQuestion } from "@/lib/daily-admin";
import { todayUtc } from "@/lib/daily";
import { prisma } from "@/lib/prisma";

const SELECT = {
  id: true,
  language: true,
  question: true,
  options: true,
  correct_answer: true,
  fecha_creacion: true,
  _count: { select: { answers: true } },
} as const;

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, "admin");
    const language = request.nextUrl.searchParams.get("language");
    if (language !== null && language !== "es" && language !== "en") {
      throw new HttpError(400, `"language" must be one of: es, en.`);
    }
    const rows = await prisma.dailyQuestion.findMany({
      where: language ? { language } : {},
      orderBy: [{ fecha_creacion: "desc" }, { id: "desc" }],
      take: 500,
      select: SELECT,
    });
    return Response.json({ data: rows.map(toAdminQuestionDto) });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireRole(request, "admin");
    const data = validateNewDailyQuestion(await readJsonObject(request));
    const created = await prisma.dailyQuestion.create({
      data: { ...data, fecha_creacion: todayUtc() },
      select: SELECT,
    });
    return Response.json(toAdminQuestionDto(created), { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
