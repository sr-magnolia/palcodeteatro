/**
 * Helpers that map Cognito identities to rows of the `users` table.
 *
 * Diary/reviews reference users by Cognito sub (`user_sub`), while the social
 * tables use `users.id`. `users.cognito_sub` links the two. Rows are created
 * lazily the first time an authenticated user needs one (profile, follow).
 *
 * Public handle (`users.username`): lowercase, [a-z0-9_-], 3-30 chars. It is
 * derived from the email local part and, on collision, suffixed with the first
 * characters of the Cognito sub.
 */

import type { CognitoUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

import { profileFromClaims, usernameCandidates } from "@/lib/user-profile-logic";

export { USERNAME_PATTERN, normalizeUsername } from "@/lib/user-profile-logic";

function baseUsername(user: CognitoUser): string {
  const local = user.email.split("@")[0] ?? "";
  const cleaned = local
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "")
    .slice(0, 24);
  return cleaned.length >= 3 ? cleaned : `user${user.sub.replace(/-/g, "").slice(0, 8)}`;
}

/** Returns the `users` row of the caller, creating it (with a username) if needed. */
export async function ensureUser(user: CognitoUser) {
  const existing = await prisma.user.findUnique({ where: { cognito_sub: user.sub } });
  if (existing?.username) return existing;

  const base = baseUsername(user);
  const suffix = user.sub.replace(/-/g, "").slice(0, 6);
  const profile = profileFromClaims(user.raw ?? {});
  const candidates = usernameCandidates(profile.preferredUsername, base, suffix);

  for (const username of candidates) {
    try {
      if (existing) {
        return await prisma.user.update({ where: { id: existing.id }, data: { username } });
      }
      return await prisma.user.create({
        data: {
          cognito_sub: user.sub,
          email: user.email,
          display_name: profile.displayName ?? (user.username || base),
          first_name: profile.firstName,
          last_name: profile.lastName,
          username,
        },
      });
    } catch (err) {
      // P2002 = unique violation (username taken, or concurrent create of the same user).
      if ((err as { code?: string }).code !== "P2002") throw err;
      const again = await prisma.user.findUnique({ where: { cognito_sub: user.sub } });
      if (again?.username) return again;
    }
  }
  throw new Error("Could not allocate a unique username.");
}
