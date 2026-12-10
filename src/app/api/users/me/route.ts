/**
 * GET /api/users/me
 *   Returns the caller's profile handle, creating the `users` row on first use.
 *   Response: { username, display_name }
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { ensureUser } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    return Response.json({ id: user.id, username: user.username, display_name: user.display_name });
  } catch (err) {
    return authErrorResponse(err);
  }
}
