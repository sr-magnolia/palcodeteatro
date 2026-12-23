/**
 * GET /api/feed (requires auth)
 *
 * Recent activity (viewed performances, new reviews, created lists) of the
 * users the caller follows. Query params (optional): limit (1-50, default 20),
 * before (ISO timestamp; returns activity older than it).
 * Response: { data: FeedItem[], next_before: string | null }
 */

import type { NextRequest } from "next/server";
import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { FEED_DEFAULT_PAGE_SIZE, FEED_MAX_PAGE_SIZE, getFeed } from "@/lib/feed";
import { ensureUser } from "@/lib/users";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuth(request);
    const caller = await ensureUser(user);
    const sp = request.nextUrl.searchParams;

    let limit = FEED_DEFAULT_PAGE_SIZE;
    const rawLimit = sp.get("limit");
    if (rawLimit !== null) {
      limit = Number(rawLimit);
      if (!Number.isInteger(limit) || limit < 1 || limit > FEED_MAX_PAGE_SIZE) {
        throw new HttpError(400, `"limit" must be an integer between 1 and ${FEED_MAX_PAGE_SIZE}.`);
      }
    }

    let before: Date | undefined;
    const rawBefore = sp.get("before");
    if (rawBefore !== null) {
      before = new Date(rawBefore);
      if (Number.isNaN(before.getTime())) {
        throw new HttpError(400, `"before" must be an ISO 8601 timestamp.`);
      }
    }

    return Response.json(await getFeed(caller.id, { limit, before, viewerSub: user.sub }));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
