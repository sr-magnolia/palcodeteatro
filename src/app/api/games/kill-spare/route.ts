/**
 * GET /api/games/kill-spare
 *   Public tables of the most eliminated and most saved productions. When the
 *   caller is authenticated, `seen_count` is how many distinct productions
 *   they have seen (a round needs at least `min_seen`); otherwise it is null.
 *   Response: KillSparePayload
 *
 * POST /api/games/kill-spare
 *   Starts a round with 4 random productions the caller has already seen
 *   (from their diary). The game can be played any number of times.
 *   Response 201: { round: { id, productions } }
 *   422 if the caller has seen fewer than 4 productions.
 */

import { authErrorResponse, getCurrentUser, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { buildTables, createRound, seenProductionIds, type KillSparePayload } from "@/lib/kill-spare";
import { KILL_SPARE_ROUND_SIZE } from "@/lib/kill-spare-logic";
import { ensureUser } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const viewer = await getCurrentUser(request);
    const [tables, seen] = await Promise.all([
      buildTables(),
      viewer ? seenProductionIds(viewer.sub) : null,
    ]);
    return Response.json({
      tables,
      seen_count: seen ? seen.length : null,
      min_seen: KILL_SPARE_ROUND_SIZE,
    } satisfies KillSparePayload);
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requireAuth(request);
    const user = await ensureUser(caller);
    const round = await createRound(user.id, caller.sub);
    return Response.json({ round }, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
