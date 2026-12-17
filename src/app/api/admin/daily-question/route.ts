/**
 * GET /api/admin/daily-question?language=es|en
 *   Admins and verified producers. Every question in the pool (optionally one
 *   language), newest first, with how many answers each has and whether the
 *   caller may edit it (`can_edit`: only the user who uploaded it).
 *   Response: { data: AdminDailyQuestionDto[] }.
 *
 * POST /api/admin/daily-question
 *   Admins and verified producers. Body: { language: "es"|"en", question,
 *   options: { label }[] (2-6), correct_index?: number | null }. Adds the
 *   question to the pool with the caller as its author; the daily question is
 *   picked at random from the pool. 201 -> AdminDailyQuestionDto.
 */
import type { NextRequest } from "next/server";
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import {
  ADMIN_QUESTION_SELECT,
  toAdminQuestionDto,
  validateNewDailyQuestion,
} from "@/lib/daily-admin";
import { todayUtc } from "@/lib/daily";
import { prisma } from "@/lib/prisma";
import { requireProductionWriter } from "@/lib/production-access";
import { ensureUser } from "@/lib/users";

export async function GET(request: NextRequest) {
  try {
    const { user: caller } = await requireProductionWriter(request);
    const language = request.nextUrl.searchParams.get("language");
    if (language !== null && language !== "es" && language !== "en") {
      throw new HttpError(400, `"language" must be one of: es, en.`);
    }
    const [user, rows] = await Promise.all([
      ensureUser(caller),
      prisma.dailyQuestion.findMany({
        where: language ? { language } : {},
        orderBy: [{ date_creation: "desc" }, { id: "desc" }],
        take: 500,
        select: ADMIN_QUESTION_SELECT,
      }),
    ]);
    return Response.json({ data: rows.map((r) => toAdminQuestionDto(r, user.id)) });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user: caller } = await requireProductionWriter(request);
    const data = validateNewDailyQuestion(await readJsonObject(request));
    const user = await ensureUser(caller);
    const created = await prisma.dailyQuestion.create({
      data: { ...data, date_creation: todayUtc(), created_by: user.id },
      select: ADMIN_QUESTION_SELECT,
    });
    return Response.json(toAdminQuestionDto(created, user.id), { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
