/**
 * Server-side authentication helpers for Palco API Routes.
 *
 * Uses `jose` to verify RS256 JWT signatures against the Cognito JWKS endpoint,
 * avoiding a full Amplify server-side setup. The JWKS is fetched and cached by
 * `jose`'s `createRemoteJWKSet` for the lifetime of the Lambda warm instance.
 */

import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type CognitoUser = {
  sub: string;
  email: string;
  username: string;
  groups: string[];
  /** Raw decoded JWT payload — available for any extra claim access. */
  raw: JWTPayload & Record<string, unknown>;
};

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

function getJwksUrl(): URL {
  const region = process.env.COGNITO_REGION ?? process.env.NEXT_PUBLIC_COGNITO_REGION ?? "us-east-1";
  const userPoolId =
    process.env.COGNITO_USER_POOL_ID ?? process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID;

  if (!userPoolId) {
    throw new Error(
      "Missing COGNITO_USER_POOL_ID (or NEXT_PUBLIC_COGNITO_USER_POOL_ID). " +
        "Set it in .env.local to enable JWT verification.",
    );
  }

  return new URL(
    `https://cognito-idp.${region}.amazonaws.com/${userPoolId}/.well-known/jwks.json`,
  );
}

/**
 * Lazily initialised JWKS — created on first call and reused across
 * invocations in the same Lambda warm container.
 */
let _jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

function getJwks(): ReturnType<typeof createRemoteJWKSet> {
  if (!_jwks) {
    _jwks = createRemoteJWKSet(getJwksUrl());
  }
  return _jwks;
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
// Core verify function
// ---------------------------------------------------------------------------

async function verifyToken(token: string): Promise<CognitoUser | null> {
  try {
    const issuer = `https://cognito-idp.${
      process.env.COGNITO_REGION ?? process.env.NEXT_PUBLIC_COGNITO_REGION ?? "us-east-1"
    }.amazonaws.com/${
      process.env.COGNITO_USER_POOL_ID ?? process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID
    }`;

    const { payload } = await jwtVerify(token, getJwks(), {
      issuer,
      // Cognito ID tokens use RS256
      algorithms: ["RS256"],
    });

    const raw = payload as JWTPayload & Record<string, unknown>;

    // Cognito ID token claims
    const sub = typeof raw.sub === "string" ? raw.sub : "";
    const email = typeof raw.email === "string" ? raw.email : "";
    const username =
      typeof raw["cognito:username"] === "string"
        ? raw["cognito:username"]
        : sub;
    const groups: string[] = Array.isArray(raw["cognito:groups"])
      ? (raw["cognito:groups"] as string[])
      : [];

    return { sub, email, username, groups, raw };
  } catch {
    // Expired, invalid signature, wrong issuer, etc.
    return null;
  }
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Attempts to authenticate the request. Returns the decoded user payload or
 * `null` if no token was provided or the token is invalid/expired.
 */
export async function getCurrentUser(request: Request): Promise<CognitoUser | null> {
  const token = extractBearerToken(request);
  if (!token) return null;
  return verifyToken(token);
}

/**
 * Returns the authenticated user or throws an `AuthError(401)` if the request
 * has no valid Bearer token.
 */
export async function requireAuth(request: Request): Promise<CognitoUser> {
  const user = await getCurrentUser(request);
  if (!user) {
    throw new AuthError(401, "Authentication required. Provide a valid Bearer token.");
  }
  return user;
}

/**
 * Returns the authenticated user or throws:
 * - `AuthError(401)` if no valid token is present
 * - `AuthError(403)` if the token is valid but the user lacks the required group
 */
export async function requireRole(
  request: Request,
  role: string,
): Promise<CognitoUser> {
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
 * Convenience helper to convert an `AuthError` into a `Response` object,
 * ready to return from an API Route handler.
 *
 * Usage:
 * ```ts
 * try {
 *   const user = await requireAuth(request);
 *   // ...
 * } catch (err) {
 *   return authErrorResponse(err);
 * }
 * ```
 */
export function authErrorResponse(err: unknown): Response {
  if (err instanceof AuthError) {
    return Response.json({ error: err.message }, { status: err.statusCode });
  }
  throw err; // re-throw unexpected errors
}
