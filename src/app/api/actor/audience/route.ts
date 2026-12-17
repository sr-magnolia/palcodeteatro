/**
 * GET /api/actor/audience
 *   Verified actors only (role "actor" in user_roles). Returns the audience of the
 *   productions the actor is credited in, counting only spectators who enabled
 *   `allow_actor_tracking` (filtered in SQL):
 *   { productions: [{ ..., unique_spectators, cities: [...] }],
 *     fans: TopFan[] (empty unless at least one spectator opted in),
 *     reviews: [...] }
 */
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import {
  getActorProductionIds,
  getAudienceByProduction,
  getReviewWall,
  getTopFans,
} from "@/lib/actor-panel";
import { ensureUser } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const actor = await ensureUser(await requireRole(request, "actor"));
    const ids = await getActorProductionIds(actor.id);
    const [productions, fans, reviews] = await Promise.all([
      getAudienceByProduction(ids),
      getTopFans(ids),
      getReviewWall(ids),
    ]);
    return Response.json({ productions, fans, reviews });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
