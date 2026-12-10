/**
 * GET /api/onboarding/suggestions
 *
 * Three productions running now, closest to the authenticated user's home city
 * and main region (favourite genres break ties). Productions already in the
 * user's diary or wishlist are excluded.
 * Response: { data: Suggestion[] }
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { getSuggestions } from "@/lib/onboarding";
import { ensureUser } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    return Response.json({ data: await getSuggestions(user) });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
