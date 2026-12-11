/**
 * GET /api/users/username-available?u=<name>
 *   Public (no authentication). Reports whether a username is free.
 *   200 { available: boolean }; 400 if `u` is missing or invalid.
 *   Advisory only: uniqueness is enforced by the DB unique index.
 */

import { HttpError, errorResponse } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { normalizeUsername } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const raw = new URL(request.url).searchParams.get("u");
    const username = raw === null ? null : normalizeUsername(raw);
    if (!username) throw new HttpError(400, "Invalid username.");

    const row = await prisma.user.findUnique({ where: { username }, select: { id: true } });
    return Response.json({ available: row === null });
  } catch (err) {
    return errorResponse(err);
  }
}
