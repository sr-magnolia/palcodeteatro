/**
 * Server-side authentication helpers for Palco API Routes.
 *
 * The browser signs in against the Amplify Gen 3 backend (src/lib/backend-client.ts)
 * and sends the session's JWT as `Authorization: Bearer`. This module verifies
 * that JWT with `jose` against the backend's own JWKS (`<AMPLIFY_BACKEND_URL>/auth/jwks`),
 * cached by `createRemoteJWKSet` for the lifetime of the warm instance.
 *
 * Roles are not in the token: they are the user's verified rows in `user_roles`
 * (granted by an admin through /api/admin/verify-role). Every signed-in user is
 * also a `spectator`.
 */
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { prisma } from "@/lib/prisma";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AuthUser = {
  /** The backend's user id (stored in `users.cognito_sub`, a legacy column name). */
  sub: string;
  email: string;
  username: string;
  /** Verified roles from `user_roles`, plus `spectator`. */
  groups: string[];
  /** Raw decoded JWT payload — available for any extra claim access. */
  raw: JWTPayload & Record<string, unknown>;
};

/** @deprecated Kept so existing imports compile; use `AuthUser`. */
export type CognitoUser = AuthUser;

/** Shape of error thrown by requireAuth / requireRole. */
export class AuthError extends Error {
  constructor(
    public readonly statusCode: 401 | 403,
    message: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

// ---------------------------------------------------------------------------
// JWKS setup
// ---------------------------------------------------------------------------

function backendUrl(): string {
  const url = process.env.AMPLIFY_BACKEND_URL;
  if (!url) {
    throw new Error(
      "Missing AMPLIFY_BACKEND_URL. Deployments set it; locally run `aws amplifygen3 local run`.",
    );
  }
  return url.replace(/\/+$/, "");
}

let _jwks: { url: string; set: ReturnType<typeof createRemoteJWKSet> } | null = null;

function getJwks(): ReturnType<typeof createRemoteJWKSet> {
  const url = `${backendUrl()}/auth/jwks`;
  if (!_jwks || _jwks.url !== url) {
    _jwks = { url, set: createRemoteJWKSet(new URL(url)) };
  }
  return _jwks.set;
}

// ---------------------------------------------------------------------------
// Token extraction
// ---------------------------------------------------------------------------

function extractBearerToken(request: Request): string | null {
  const authorization = request.headers.get("Authorization");
  if (!authorization) return null;
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return match ? match[1] : null;
}

// ---------------------------------------------------------------------------
// Roles
// ---------------------------------------------------------------------------

async function rolesFor(sub: string): Promise<string[]> {
  const rows = await prisma.userRole.findMany({
    where: { user: { cognito_sub: sub }, verified_at: { not: null } },
    select: { role: true },
  });
  const roles = new Set<string>(["spectator"]);
  for (const r of rows) roles.add(r.role);
  return [...roles];
}

// ---------------------------------------------------------------------------
// Core verify function
// ---------------------------------------------------------------------------

async function verifyToken(token: string): Promise<AuthUser | null> {
  let raw: JWTPayload & Record<string, unknown>;
  try {
    // Signed by this backend's keys (the JWKS decides the algorithm); expiry is checked.
    const { payload } = await jwtVerify(token, getJwks());
    raw = payload as JWTPayload & Record<string, unknown>;
  } catch {
    // Expired, invalid signature, unknown key, etc.
    return null;
  }
  const sub = typeof raw.sub === "string" ? raw.sub : "";
  if (!sub) return null;
  const email = typeof raw.email === "string" ? raw.email : "";
  const username = typeof raw.name === "string" && raw.name ? raw.name : sub;
  return { sub, email, username, groups: await rolesFor(sub), raw };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Attempts to authenticate the request. Returns the decoded user or `null` if
 * no token was provided or the token is invalid/expired.
 */
export async function getCurrentUser(request: Request): Promise<AuthUser | null> {
  const token = extractBearerToken(request);
  if (!token) return null;
  return verifyToken(token);
}

/**
 * Returns the authenticated user or throws an `AuthError(401)` if the request
 * has no valid Bearer token.
 */
export async function requireAuth(request: Request): Promise<AuthUser> {
  const user = await getCurrentUser(request);
  if (!user) {
    throw new AuthError(401, "Authentication required. Provide a valid Bearer token.");
  }
  return user;
}

/**
 * Returns the authenticated user or throws:
 * - `AuthError(401)` if no valid token is present
 * - `AuthError(403)` if the token is valid but the user lacks the required role
 */
export async function requireRole(request: Request, role: string): Promise<AuthUser> {
  const user = await requireAuth(request);
  if (!user.groups.includes(role)) {
    throw new AuthError(
      403,
      `Access denied. Required role: "${role}". Your roles: ${user.groups.join(", ") || "none"}.`,
    );
  }
  return user;
}

/**
 * Converts an `AuthError` into a `Response`, ready to return from an API Route
 * handler. Re-throws anything else.
 */
export function authErrorResponse(err: unknown): Response {
  if (err instanceof AuthError) {
    return Response.json({ error: err.message }, { status: err.statusCode });
  }
  throw err; // re-throw unexpected errors
}
