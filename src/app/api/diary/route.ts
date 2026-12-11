/**
 * GET /api/diary
 *
 * The authenticated user's viewed performances, newest first.
 * Query params (optional): page, pageSize (max 50).
 *
 * POST /api/diary
 *
 * Registers a viewed performance for the authenticated user. Required:
 * production_id, seen_at (YYYY-MM-DD), and theater_id or seat_section
 * (the theater may be omitted if the seat section is given).
 */

import type { NextRequest } from "next/server";
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import {
  assertDiaryReferencesExist,
  toPublicEntry,
  validateDiaryEntry,
} from "@/lib/diary-validation";
import { awardBadges } from "@/lib/badges";
import { prisma } from "@/lib/prisma";
import { recordActivity } from "@/lib/streak";

function intParam(sp: URLSearchParams, key: string, def: number, min: number, max: number) {
  const raw = sp.get(key);
  if (raw === null) return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `"${key}" must be an integer between ${min} and ${max}.`);
  }
  return n;
}

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const sp = request.nextUrl.searchParams;
    const page = intParam(sp, "page", 1, 1, 100000);
    const pageSize = intParam(sp, "pageSize", 20, 1, 50);

    const where = { user_sub: user.sub };
    const [total, entries] = await Promise.all([
      prisma.diaryEntry.count({ where }),
      prisma.diaryEntry.findMany({
        where,
        orderBy: [{ seen_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: { production: { include: { play: true } }, theater: true },
      }),
    ]);

    const data = entries.map(toPublicEntry);
    return Response.json({ data, page, pageSize, total });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const data = validateDiaryEntry(await readJsonObject(request), false);
    await assertDiaryReferencesExist(data);

    const entry = await prisma.diaryEntry.create({
      data: {
        user_sub: user.sub,
        production_id: data.production_id!,
        seen_at: data.seen_at!,
        seen_country: data.seen_country,
        seen_city: data.seen_city,
        theater_id: data.theater_id,
        seat_section: data.seat_section,
        seat_row: data.seat_row,
        seat_number: data.seat_number,
        private_note: data.private_note,
      },
    });
    await recordActivity(user);
    const newBadges = await awardBadges(user);
    const body: Record<string, unknown> = toPublicEntry(entry);
    body.new_badges = newBadges;
    return Response.json(body, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
