/**
 * GET /api/diary/on-this-day (requires auth)
 *
 * Performances the caller saw on this day (month + day) in previous years,
 * most recent year first. Query param (optional): date=YYYY-MM-DD, the
 * caller's local "today" (defaults to the server's UTC date).
 * Response: { date, data: [{ id, seen_at, years_ago, production }] }
 */

import type { NextRequest } from "next/server";
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { parseDateParam, todayUtc } from "@/lib/daily";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const today = parseDateParam(request.nextUrl.searchParams.get("date"), todayUtc());
    const month = today.getUTCMonth() + 1;
    const day = today.getUTCDate();
    const year = today.getUTCFullYear();

    const ids = await prisma.$queryRaw<{ id: number }[]>`
      SELECT id FROM diary_entries
      WHERE user_sub = ${user.sub}
        AND EXTRACT(MONTH FROM seen_at) = ${month}
        AND EXTRACT(DAY FROM seen_at) = ${day}
        AND EXTRACT(YEAR FROM seen_at) < ${year}`;

    const entries = await prisma.diaryEntry.findMany({
      where: { id: { in: ids.map((r) => r.id) } },
      orderBy: [{ seen_at: "desc" }, { id: "desc" }],
      select: {
        id: true,
        seen_at: true,
        production: {
          select: {
            id: true,
            play_id: true,
            city: true,
            country: true,
            play: { select: { title_es: true, title_en: true } },
          },
        },
      },
    });

    const data = entries.map((e) => ({
      id: e.id,
      seen_at: e.seen_at.toISOString(),
      years_ago: year - e.seen_at.getUTCFullYear(),
      production: {
        id: e.production.id,
        play_id: e.production.play_id,
        title_es: e.production.play.title_es,
        title_en: e.production.play.title_en,
        city: e.production.city,
        country: e.production.country,
      },
    }));
    return Response.json({ date: today.toISOString().slice(0, 10), data });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
