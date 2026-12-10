/**
 * /api/users/[username]/follow (all methods require auth)
 *   GET    -> { is_self, following }
 *   POST   -> follow the user (idempotent) -> { following: true }
 *   DELETE -> unfollow the user (idempotent) -> { following: false }
 * Following yourself is rejected with 422.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ensureUser, normalizeUsername } from "@/lib/users";

type Ctx = { params: Promise<{ username: string }> };

async function resolve(request: Request, ctx: Ctx) {
  const caller = await ensureUser(await requireAuth(request));
  const username = normalizeUsername(decodeURIComponent((await ctx.params).username));
  const target = username ? await prisma.user.findUnique({ where: { username } }) : null;
  if (!target) throw new HttpError(404, "User not found.");
  return { caller, target };
}

function fail(err: unknown) {
  if (err instanceof HttpError) return errorResponse(err);
  return authErrorResponse(err);
}

export async function GET(request: Request, ctx: Ctx) {
  try {
    const { caller, target } = await resolve(request, ctx);
    if (caller.id === target.id) return Response.json({ is_self: true, following: false });
    const row = await prisma.follow.findUnique({
      where: { follower_id_followee_id: { follower_id: caller.id, followee_id: target.id } },
    });
    return Response.json({ is_self: false, following: row !== null });
  } catch (err) {
    return fail(err);
  }
}

export async function POST(request: Request, ctx: Ctx) {
  try {
    const { caller, target } = await resolve(request, ctx);
    if (caller.id === target.id) throw new HttpError(422, "You cannot follow yourself.");
    const key = { follower_id: caller.id, followee_id: target.id };
    await prisma.follow.upsert({
      where: { follower_id_followee_id: key },
      create: key,
      update: {},
    });
    return Response.json({ following: true });
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    const { caller, target } = await resolve(request, ctx);
    await prisma.follow.deleteMany({
      where: { follower_id: caller.id, followee_id: target.id },
    });
    return Response.json({ following: false });
  } catch (err) {
    return fail(err);
  }
}
