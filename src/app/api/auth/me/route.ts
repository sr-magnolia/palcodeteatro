/**
 * GET /api/auth/me
 *
 * Protected endpoint that demonstrates JWT verification using `lib/auth.ts`.
 * Returns the authenticated user's id, email and roles (from `user_roles`)
 * for the validated Bearer token.
 *
 * Usage:
 *   GET /api/auth/me
 *   Authorization: Bearer <backend session JWT>
 *
 * Responses:
 *   200 { sub, email, username, groups }
 *   401 { error: "Authentication required..." }
 */

import { requireAuth, authErrorResponse } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const user = await requireAuth(request);

    return Response.json({
      sub: user.sub,
      email: user.email,
      username: user.username,
      groups: user.groups,
    });
  } catch (err) {
    return authErrorResponse(err);
  }
}
