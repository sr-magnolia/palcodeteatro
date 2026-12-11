/**
 * GET /api/recommendations (requires auth)
 *
 * Recommended productions (never ones already in the caller's diary) and users
 * with high theatrical affinity (>= 2 shared identity-game choices). Callers
 * without history get the most popular productions.
 * Response: Recommendations (see lib/recommendations.ts)
 */
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { getRecommendations } from "@/lib/recommendations";
import { ensureUser } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    return Response.json(await getRecommendations(user));
  } catch (err) {
    return authErrorResponse(err);
  }
}
