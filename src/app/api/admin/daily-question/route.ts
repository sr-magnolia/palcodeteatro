/**
 * GET /api/admin/daily-question?language=es|en&page=1&pageSize=10|20|50
 *   Admins and verified producers. The questions in the pool (optionally one
 *   language), newest first, one page at a time, with how many answers each
 *   has and whether the caller may edit it (`can_edit`: only the user who
 *   uploaded it).
 *   Response: { data: AdminDailyQuestionDto[], page, pageSize, total }.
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
  parseQuestionPagination,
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
    const { page, pageSize } = parseQuestionPagination(request.nextUrl.searchParams);
    const where = language ? { language } : {};
    const [user, total, rows] = await Promise.all([
      ensureUser(caller),
      prisma.dailyQuestion.count({ where }),
      prisma.dailyQuestion.findMany({
        where,
        orderBy: [{ date_creation: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: ADMIN_QUESTION_SELECT,
      }),
    ]);
    return Response.json({
      data: rows.map((r) => toAdminQuestionDto(r, user.id)),
      page,
      pageSize,
      total,
    });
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
