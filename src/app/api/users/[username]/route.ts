/**
 * GET /api/users/[username]
 *   Public profile: viewed performances, average rating, featured reviews,
 *   lists, wishlist and statistics. 404 if the username does not exist.
 */

import { HttpError, errorResponse } from "@/lib/api";
import { getProfile } from "@/lib/profile";
import { prisma } from "@/lib/prisma";
import { normalizeUsername } from "@/lib/users";

export async function GET(_request: Request, ctx: { params: Promise<{ username: string }> }) {
  try {
    const username = normalizeUsername(decodeURIComponent((await ctx.params).username));
    if (!username) throw new HttpError(404, "User not found.");

    const user = await prisma.user.findUnique({ where: { username } });
    if (!user) throw new HttpError(404, "User not found.");

    return Response.json(await getProfile({ ...user, username }));
  } catch (err) {
    return errorResponse(err);
  }
}
