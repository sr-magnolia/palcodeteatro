/**
 * PUT /api/diary/[id]
 *   Partial update of one of the caller's own diary entries.
 *
 * DELETE /api/diary/[id]
 *   Deletes one of the caller's own diary entries (204).
 *
 * Entries belonging to other users return 404 so their existence is not leaked.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import {
  assertDiaryReferencesExist,
  toPublicEntry,
  validateDiaryEntry,
} from "@/lib/diary-validation";
import { prisma } from "@/lib/prisma";

async function findOwned(id: number, userSub: string) {
  const entry = await prisma.diaryEntry.findUnique({ where: { id } });
  if (!entry || entry.user_sub !== userSub) throw new HttpError(404, "Diary entry not found.");
  return entry;
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request);
    const id = parseId((await ctx.params).id);
    const data = validateDiaryEntry(await readJsonObject(request), true);
    const existing = await findOwned(id, user.sub);
    await assertDiaryReferencesExist(data);

    const theater = data.theater_id !== undefined ? data.theater_id : existing.theater_id;
    const section = data.seat_section !== undefined ? data.seat_section : existing.seat_section;
    if (theater == null && section == null) {
      throw new HttpError(400, `Either "theater_id" or "seat_section" must remain set.`);
    }

    const entry = await prisma.diaryEntry.update({ where: { id }, data });
    return Response.json(toPublicEntry(entry));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireAuth(request);
    const id = parseId((await ctx.params).id);
    await findOwned(id, user.sub);
    await prisma.diaryEntry.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
