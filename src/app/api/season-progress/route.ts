/**
 * GET /api/season-progress (requires auth)
 *
 * For each company the caller follows: how many plays of its active season
 * (running or upcoming productions) the caller has seen. Computed on every
 * request from the diary, so a new entry is reflected immediately.
 * Response: { data: [{ company_id, company_name, total, seen, remaining }] }
 */
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { getSeasonProgress } from "@/lib/season";
import { ensureUser } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const cognito = await requireAuth(request);
    const user = await ensureUser(cognito);
    return Response.json({ data: await getSeasonProgress(user.id, cognito.sub) });
  } catch (err) {
    return authErrorResponse(err);
  }
}
