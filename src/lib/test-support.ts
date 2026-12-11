/**
 * Helpers for API Route tests. No database and no AWS needed:
 * - `installFakePrisma` puts a fake client on `globalThis.prisma`, which
 *   `src/lib/prisma.ts` reuses instead of building a real PrismaClient.
 * - `setupTestAuth` generates an RS256 key pair, serves its JWKS through a
 *   stubbed `fetch`, and mints Cognito-like ID tokens that the real
 *   `requireAuth` / `requireRole` accept.
 *
 * Call both BEFORE dynamically importing a route module.
 */

import { SignJWT, exportJWK, generateKeyPair } from "jose";

const POOL_ID = "us-east-1_TESTPOOL";
const ISSUER = `https://cognito-idp.us-east-1.amazonaws.com/${POOL_ID}`;
const JWKS_URL = `${ISSUER}/.well-known/jwks.json`;

export function installFakePrisma(fake: Record<string, unknown>) {
  (globalThis as unknown as { prisma: unknown }).prisma = fake;
}

export async function setupTestAuth() {
  process.env.COGNITO_USER_POOL_ID = POOL_ID;
  process.env.COGNITO_REGION = "us-east-1";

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
    return new SignJWT({
      email: "tester@example.com",
      "cognito:username": "tester",
      "cognito:groups": opts.groups ?? [],
    })
      .setProtectedHeader({ alg: "RS256", kid: "test-key" })
      .setSubject(opts.sub ?? "sub-test-1")
      .setIssuer(ISSUER)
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
