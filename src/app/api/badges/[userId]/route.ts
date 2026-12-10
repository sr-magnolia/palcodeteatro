/**
 * GET /api/badges/[userId]
 *
 * Public: badges earned by the user (`users.id`) plus the passport map data
 * (visited cities with counts; `map_active` is true only with performances in
 * more than one country or city). 404 if the user does not exist.
 */

import { HttpError, errorResponse, parseId } from "@/lib/api";
import { getBadgesResponse } from "@/lib/badges";

export async function GET(_request: Request, ctx: { params: Promise<{ userId: string }> }) {
  try {
    const userId = parseId((await ctx.params).userId, "userId");
    const data = await getBadgesResponse(userId);
    if (!data) throw new HttpError(404, "User not found.");
    return Response.json(data);
  } catch (err) {
    return errorResponse(err);
  }
}
