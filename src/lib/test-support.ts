/**
 * Helpers for API Route tests. No database and no AWS needed:
 * - `installFakePrisma` puts a fake client on `globalThis.prisma`, which
 *   `src/lib/prisma.ts` reuses instead of building a real PrismaClient.
 * - `setupTestAuth` generates an RS256 key pair, serves its JWKS through a
 *   stubbed `fetch` at `<AMPLIFY_BACKEND_URL>/auth/jwks`, and mints backend-like
 *   JWTs that the real `requireAuth` / `requireRole` accept. The `groups` given
 *   to `mintToken` become that user's verified `user_roles` rows in the fake
 *   client (unless the test provides its own `userRole.findMany`).
 *
 * Call both BEFORE dynamically importing a route module.
 */
import { SignJWT, exportJWK, generateKeyPair } from "jose";

const BACKEND_URL = "https://test.backend.amplify.app";
const JWKS_URL = `${BACKEND_URL}/auth/jwks`;

/** Verified roles per user id, filled by `mintToken`. */
const testRoles = new Map<string, string[]>();

export function installFakePrisma(fake: Record<string, unknown>) {
  const userRole = (fake.userRole ??= {}) as Record<string, unknown>;
  userRole.findMany ??= async (args: { where?: { user?: { cognito_sub?: string } } }) =>
    (testRoles.get(args.where?.user?.cognito_sub ?? "") ?? []).map((role) => ({ role }));
  (globalThis as unknown as { prisma: unknown }).prisma = fake;
}

export async function setupTestAuth() {
  process.env.AMPLIFY_BACKEND_URL = BACKEND_URL;

  const { publicKey, privateKey } = await generateKeyPair("RS256");
  const jwk = { ...(await exportJWK(publicKey)), kid: "test-key", alg: "RS256", use: "sig" };

  const realFetch = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (url === JWKS_URL) {
      return new Response(JSON.stringify({ keys: [jwk] }), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return realFetch(input, init);
  }) as typeof fetch;

  async function mintToken(opts: { sub?: string; groups?: string[] } = {}): Promise<string> {
    const sub = opts.sub ?? "sub-test-1";
    testRoles.set(sub, opts.groups ?? []);
    return new SignJWT({ email: "tester@example.com", name: "tester" })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setSubject(sub)
      .setIssuedAt()
      .setExpirationTime("5m")
      .sign(privateKey);
  }

  return { mintToken };
}

export function jsonRequest(
  url: string,
  opts: { method?: string; token?: string; body?: unknown } = {},
): Request {
  const headers: Record<string, string> = {};
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  return new Request(url, {
    method: opts.method ?? "GET",
    headers,
    body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
  });
}
