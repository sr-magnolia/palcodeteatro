/**
 * POST /api/onboarding/history with play_id entries (plays with no production
 * in the catalog). Prisma is faked; real auth code runs.
 */
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { NextRequest } from "next/server";
import { installFakePrisma, setupTestAuth } from "@/lib/test-support";

type Handler = (req: NextRequest) => Promise<Response>;

const calls: { name: string; args: unknown }[] = [];
let productions: { id: number; play_id: number; country: string; city: string }[] = [];

const fakePrisma = {
  play: {
    findUnique: async ({ where }: { where: { id: number } }) =>
      where.id === 5 ? { id: 5 } : null,
  },
  production: {
    findUnique: async ({ where }: { where: { id: number } }) =>
      productions.some((p) => p.id === where.id) ? { id: where.id } : null,
    findFirst: async (args: {
      where: { play_id: number; country: { equals: string }; city: { equals: string } };
    }) => {
      calls.push({ name: "production.findFirst", args });
      const w = args.where;
      return (
        productions.find(
          (p) =>
            p.play_id === w.play_id &&
            p.country.toLowerCase() === w.country.equals.toLowerCase() &&
            p.city.toLowerCase() === w.city.equals.toLowerCase(),
        ) ?? null
      );
    },
    create: async (args: { data: { play_id: number; country: string; city: string } }) => {
      calls.push({ name: "production.create", args });
      const row = { id: 100 + productions.length, ...args.data };
      productions.push(row);
      return { id: row.id };
    },
  },
  diaryEntry: {
    findMany: async () => [],
    createMany: async (args: unknown) => {
      calls.push({ name: "diaryEntry.createMany", args });
      return { count: 1 };
    },
  },
  // recordActivity -> ensureUser / streak: keep them out of the way.
  user: { findUnique: async () => ({ id: 1, username: "tester" }) },
  streak: { findUnique: async () => null, upsert: async () => ({}) },
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakePrisma),
};

let mintToken: (o?: { sub?: string }) => Promise<string>;
let history: { POST: Handler };

const post = (token: string, body: unknown) =>
  history.POST(
    new NextRequest("http://localhost/api/onboarding/history", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );

before(async () => {
  installFakePrisma(fakePrisma);
  ({ mintToken } = await setupTestAuth());
  history = (await import("@/app/api/onboarding/history/route")) as never;
});

test("play without productions: creates a pending production and logs the show", async () => {
  productions = [];
  calls.length = 0;
  const token = await mintToken({ sub: "sub-a" });
  const res = await post(token, {
    entries: [{ play_id: 5, seen_at: "2026-12-17", seen_country: "mexico", seen_city: " CDMX " }],
  });
  assert.equal(res.status, 201);
  const body = (await res.json()) as { created: number; production_ids: number[] };
  assert.equal(body.created, 1);
  const created = calls.find((c) => c.name === "production.create")!.args as {
    data: Record<string, unknown>;
  };
  assert.equal(created.data.approval_status, "pending");
  assert.equal(created.data.created_by_sub, "sub-a");
  assert.equal(created.data.country, "México");
  assert.equal(created.data.city, "CDMX");
  assert.deepEqual(body.production_ids, [100]);
});

test("play_id entry reuses an existing production in the same city", async () => {
  productions = [{ id: 42, play_id: 5, country: "México", city: "CDMX" }];
  calls.length = 0;
  const token = await mintToken({ sub: "sub-a" });
  const res = await post(token, {
    entries: [{ play_id: 5, seen_at: "2026-12-17", seen_country: "mx", seen_city: "cdmx" }],
  });
  assert.equal(res.status, 201);
  assert.deepEqual(((await res.json()) as { production_ids: number[] }).production_ids, [42]);
  assert.equal(calls.filter((c) => c.name === "production.create").length, 0);
});

test("play_id entry requires a supported country and a city, and nothing is created", async () => {
  productions = [];
  calls.length = 0;
  const token = await mintToken();
  const bad = [
    { play_id: 5, seen_at: "2026-12-17", seen_country: "France", seen_city: "Paris" },
    { play_id: 5, seen_at: "2026-12-17", seen_country: "mx" },
    { play_id: 5, production_id: 1, seen_at: "2026-12-17", seen_country: "mx", seen_city: "X" },
  ];
  for (const entry of bad) {
    assert.equal((await post(token, { entries: [entry] })).status, 400);
  }
  assert.equal(calls.filter((c) => c.name === "production.create").length, 0);
});

test("unknown play_id returns 400", async () => {
  const token = await mintToken();
  const res = await post(token, {
    entries: [{ play_id: 999, seen_at: "2026-12-17", seen_country: "mx", seen_city: "CDMX" }],
  });
  assert.equal(res.status, 400);
});
