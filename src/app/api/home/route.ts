/**
 * GET /api/home (auth optional)
 *
 * Personalised home content: popular productions of the last 7 days, upcoming
 * premieres (next 30 days) in the user's region and recent activity of
 * followed users. Anonymous callers get region-agnostic content and
 * `following: null`.
 * Response: HomeData (see lib/home.ts)
 */

import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getHomeData } from "@/lib/home";
import { ensureUser } from "@/lib/users";

export async function GET(request: NextRequest) {
  const cognito = await getCurrentUser(request);
  const user = cognito ? await ensureUser(cognito) : null;
  return Response.json(await getHomeData(user));
}
