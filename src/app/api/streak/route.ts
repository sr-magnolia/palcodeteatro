/**
 * GET /api/streak (requires auth)
 *
 * The caller's weekly streak. Shows 0 once a full week passed without activity.
 * Response: { current: number, active_this_week: boolean }
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { getStreak } from "@/lib/streak";
import { ensureUser } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    return Response.json(await getStreak(user.id));
  } catch (err) {
    return authErrorResponse(err);
  }
}
