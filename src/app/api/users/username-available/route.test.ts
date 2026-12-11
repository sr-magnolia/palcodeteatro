/**
 * Example tests for GET /api/users/username-available.
 * Real route handler; only Prisma is stubbed (fake on globalThis).
 *
 * Validates: Requirements 3.1, 3.2, 3.3
 */
import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import { installFakePrisma } from "@/lib/test-support";

type Handler = (req: Request) => Promise<Response>;

const TAKEN = "taken_name";
const lookups: unknown[] = [];

const fakePrisma = {
  user: {
    findUnique: async (args: { where: { username: string } }) => {
      lookups.push(args);
      return args.where.username === TAKEN ? { id: 1 } : null;
    },
  },
};

let GET: Handler;

before(async () => {
  installFakePrisma(fakePrisma);
  GET = (await import("./route")).GET;
});

beforeEach(() => {
  lookups.length = 0;
});

const call = (query: string, headers?: Record<string, string>) =>
  GET(new Request(`http://localhost/api/users/username-available${query}`, { headers }));

test("free username -> 200 { available: true }", async () => {
  const res = await call("?u=free_name");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { available: true });
});

test("taken username -> 200 { available: false }", async () => {
  const res = await call(`?u=${TAKEN}`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { available: false });
});

test("username is trimmed and lowercased before lookup", async () => {
  const res = await call(`?u=${encodeURIComponent("  TAKEN_Name ")}`);
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { available: false });
  assert.deepEqual(lookups, [{ where: { username: TAKEN }, select: { id: true } }]);
});

test("invalid username -> 400 without querying the database", async () => {
  for (const u of ["ab", "has space", "bad!char", "x".repeat(31), ""]) {
    const res = await call(`?u=${encodeURIComponent(u)}`);
    assert.equal(res.status, 400, `u=${JSON.stringify(u)}`);
  }
  assert.equal(lookups.length, 0);
});

test("missing u -> 400", async () => {
  const res = await call("");
  assert.equal(res.status, 400);
  assert.equal(lookups.length, 0);
});

test("request without Authorization header is answered (not 401)", async () => {
  const res = await call("?u=free_name", {});
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("authorization"), null);
  assert.deepEqual(await res.json(), { available: true });
});
