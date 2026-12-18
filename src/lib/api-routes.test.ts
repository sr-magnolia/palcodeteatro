/**
 * Integration tests for the critical API Routes (diary, reviews,
 * games/kill-spare, admin/moderate). Real route handlers and real auth code
 * run; only Prisma (fake on globalThis) and the backend JWKS fetch are stubbed.
 *
 * Auth contract (src/lib/auth.ts), verified below:
 *   - no token / invalid token          -> 401
 *   - valid token without required role -> 403 (requireRole)
 */

import assert from "node:assert/strict";
import { before, test } from "node:test";
import { NextRequest } from "next/server";
import { installFakePrisma, setupTestAuth } from "./test-support";

type Handler = (req: NextRequest) => Promise<Response>;

const calls: { name: string; args: unknown }[] = [];
const rec = <T>(name: string, result: T) => async (args?: unknown) => {
  calls.push({ name, args });
  return result;
};

// In-memory category rows, to check the real getCategoryAverages query shape.
const categoryRows = [
  { category: "text", score: 4 },
  { category: "text", score: 5 },
  { category: "text", score: null },
  { category: "sound", score: null },
  { category: "performance", score: 3 },
  { category: "performance", score: 4 },
  { category: "performance", score: 4 },
];

// What the (user_sub, production_id) unique lookup returns; null = no review yet.
let existingReview: { id: number } | null = null;
let seenDiary: { production_id: number }[] = [];

const fakePrisma = {
  diaryEntry: {
    count: rec("diaryEntry.count", 0),
    findMany: async () => seenDiary,
  },
  review: {
    count: rec("review.count", 0),
    findMany: rec("review.findMany", []),
    findUnique: async ({
      where,
    }: {
      where: { id?: number; user_sub_production_id?: { user_sub: string; production_id: number } };
    }) => {
      if (where.user_sub_production_id) return existingReview;
      return where.id === 7 ? { id: 7, user_sub: "sub-test-1" } : null;
    },
    update: rec("review.update", {}),
    delete: rec("review.delete", {}),
  },
  reviewReport: { updateMany: rec("reviewReport.updateMany", { count: 1 }) },
  reviewCategory: {
    // Emulates Postgres: applies `where.score.not = null`, groups, averages.
    groupBy: async (args: { where: { score?: { not: null } } }) => {
      calls.push({ name: "reviewCategory.groupBy", args });
      const rows = args.where.score?.not === null ? categoryRows.filter((r) => r.score !== null) : categoryRows;
      const groups = new Map<string, number[]>();
      for (const r of rows) {
        const list = groups.get(r.category) ?? [];
        if (r.score !== null) list.push(r.score);
        groups.set(r.category, list);
      }
      return [...groups.entries()].map(([category, scores]) => ({
        category,
        _avg: { score: scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : null },
        _count: { score: scores.length },
      }));
    },
  },
  killSpareVote: { groupBy: rec("killSpareVote.groupBy", []) },
  killSpareRound: { create: rec("killSpareRound.create", { id: 99 }) },
  production: { findMany: async () => [], findUnique: async () => ({ id: 1, country: "MX" }) },
  user: {
    findUnique: async () => ({ id: 1, username: "tester" }),
    findMany: async () => [
      { cognito_sub: "sub-test-1", username: "tester", display_name: "Tester" },
    ],
  },
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakePrisma),
};

let mintToken: (o?: { sub?: string; groups?: string[] }) => Promise<string>;
let diary: { GET: Handler; POST: Handler };
let reviews: { GET: Handler; POST: Handler };
let reviewById: {
  PUT: (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => Promise<Response>;
};
let killSpare: { GET: Handler; POST: Handler };
let moderate: { GET: Handler; POST: Handler };

const req = (url: string, o: { method?: string; token?: string; body?: unknown } = {}) =>
  new NextRequest(`http://localhost${url}`, {
    method: o.method ?? "GET",
    headers: {
      ...(o.token ? { Authorization: `Bearer ${o.token}` } : {}),
      ...(o.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: o.body === undefined ? undefined : JSON.stringify(o.body),
  });

before(async () => {
  installFakePrisma(fakePrisma);
  ({ mintToken } = await setupTestAuth());
  diary = (await import("@/app/api/diary/route")) as never;
  reviews = (await import("@/app/api/reviews/route")) as never;
  reviewById = (await import("@/app/api/reviews/[id]/route")) as never;
  killSpare = (await import("@/app/api/games/kill-spare/route")) as never;
  moderate = (await import("@/app/api/admin/moderate/route")) as never;
});

// --- Protected endpoints without a valid token -> 401 -----------------------

const protectedCalls: [string, () => Promise<Response>][] = [
  ["GET /api/diary", () => diary.GET(req("/api/diary"))],
  ["POST /api/diary", () => diary.POST(req("/api/diary", { method: "POST", body: {} }))],
  ["POST /api/reviews", () => reviews.POST(req("/api/reviews", { method: "POST", body: {} }))],
  ["POST /api/games/kill-spare", () => killSpare.POST(req("/api/games/kill-spare", { method: "POST" }))],
  ["GET /api/admin/moderate", () => moderate.GET(req("/api/admin/moderate"))],
  ["POST /api/admin/moderate", () => moderate.POST(req("/api/admin/moderate", { method: "POST", body: {} }))],
];

for (const [name, call] of protectedCalls) {
  test(`${name} returns 401 without a token`, async () => {
    assert.equal((await call()).status, 401);
  });
}

test("a garbage bearer token is rejected with 401", async () => {
  const res = await diary.GET(req("/api/diary", { token: "not.a.jwt" }));
  assert.equal(res.status, 401);
});

test("admin/moderate returns 403 for a valid token without the admin group", async () => {
  const token = await mintToken({ groups: ["spectator"] });
  assert.equal((await moderate.GET(req("/api/admin/moderate", { token }))).status, 403);
  const post = await moderate.POST(
    req("/api/admin/moderate", { method: "POST", token, body: { review_id: 7, action: "hide" } }),
  );
  assert.equal(post.status, 403);
  assert.equal(calls.filter((c) => c.name === "review.update").length, 0);
});

// --- diary ------------------------------------------------------------------

test("GET /api/diary returns the caller's paginated entries", async () => {
  const token = await mintToken();
  const res = await diary.GET(req("/api/diary?pageSize=10", { token }));
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { data: [], page: 1, pageSize: 10, total: 0 });
});

test("GET /api/diary rejects an out-of-range pageSize with 400", async () => {
  const token = await mintToken();
  assert.equal((await diary.GET(req("/api/diary?pageSize=500", { token }))).status, 400);
});

test("POST /api/diary rejects an invalid body with 400", async () => {
  const token = await mintToken();
  assert.equal((await diary.POST(req("/api/diary", { method: "POST", token, body: {} }))).status, 400);
});

// --- reviews ----------------------------------------------------------------

test("GET /api/reviews requires a valid productionId", async () => {
  assert.equal((await reviews.GET(req("/api/reviews"))).status, 400);
});

test("GET /api/reviews is public and category averages exclude NULL scores", async () => {
  const res = await reviews.GET(req("/api/reviews?productionId=1"));
  assert.equal(res.status, 200);
  const body = (await res.json()) as {
    category_averages: { category: string; average: number | null; count: number }[];
  };
  const by = new Map(body.category_averages.map((c) => [c.category, c]));
  // text: scores 4, 5 and one NULL -> average 4.5 over 2 votes (not 3 votes).
  assert.deepEqual(by.get("text"), { category: "text", average: 4.5, count: 2 });
  // performance: 3, 4, 4 -> 3.67
  assert.deepEqual(by.get("performance"), { category: "performance", average: 3.67, count: 3 });
  // sound: only NULL -> no average, zero count.
  assert.deepEqual(by.get("sound"), { category: "sound", average: null, count: 0 });
  const groupBy = calls.filter((c) => c.name === "reviewCategory.groupBy").at(-1)!.args as {
    where: { score: { not: null } };
  };
  assert.deepEqual(groupBy.where.score, { not: null });
});

test("POST /api/reviews rejects an invalid body with 400", async () => {
  const token = await mintToken();
  const res = await reviews.POST(req("/api/reviews", { method: "POST", token, body: { foo: 1 } }));
  assert.equal(res.status, 400);
});

test("POST /api/reviews returns 409 when the user already reviewed the production", async () => {
  existingReview = { id: 3 };
  calls.length = 0;
  const token = await mintToken();
  const res = await reviews.POST(
    req("/api/reviews", {
      method: "POST",
      token,
      body: { production_id: 1, review_language: "es", overall_score: 4 },
    }),
  );
  existingReview = null;
  assert.equal(res.status, 409);
  assert.equal(calls.filter((c) => c.name === "review.create").length, 0);
});

test("PUT /api/reviews/[id] marks the review as edited", async () => {
  calls.length = 0;
  const token = await mintToken();
  const res = await reviewById.PUT(
    req("/api/reviews/7", { method: "PUT", token, body: { review_text: "Cambié de opinión" } }),
    { params: Promise.resolve({ id: "7" }) },
  );
  assert.equal(res.status, 200);
  const update = calls.filter((c) => c.name === "review.update").at(-1)!.args as {
    data: { review_text: string; edited_at: Date };
  };
  assert.equal(update.data.review_text, "Cambié de opinión");
  assert.ok(update.data.edited_at instanceof Date);
});

// --- games/kill-spare -------------------------------------------------------

test("GET /api/games/kill-spare is public and reports seen_count null when anonymous", async () => {
  const res = await killSpare.GET(req("/api/games/kill-spare"));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { seen_count: number | null; min_seen: number };
  assert.equal(body.seen_count, null);
  assert.equal(body.min_seen, 4);
});

test("POST /api/games/kill-spare returns 422 with fewer than 4 seen productions", async () => {
  seenDiary = [{ production_id: 1 }, { production_id: 2 }, { production_id: 3 }];
  const token = await mintToken();
  assert.equal((await killSpare.POST(req("/api/games/kill-spare", { method: "POST", token }))).status, 422);
});

test("POST /api/games/kill-spare creates a round with 4 seen productions", async () => {
  seenDiary = [1, 2, 3, 4, 5].map((production_id) => ({ production_id }));
  const token = await mintToken();
  const res = await killSpare.POST(req("/api/games/kill-spare", { method: "POST", token }));
  assert.equal(res.status, 201);
  const created = calls.filter((c) => c.name === "killSpareRound.create").at(-1)!.args as {
    data: { user_id: number; production_ids: number[] };
  };
  assert.equal(created.data.production_ids.length, 4);
  assert.ok(created.data.production_ids.every((id) => id >= 1 && id <= 5));
});

// --- admin/moderate ---------------------------------------------------------

test("admin can hide a review (row kept, open reports resolved)", async () => {
  calls.length = 0;
  const token = await mintToken({ groups: ["admin"] });
  const res = await moderate.POST(
    req("/api/admin/moderate", { method: "POST", token, body: { review_id: 7, action: "hide" } }),
  );
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { review_id: 7, action: "hide", deleted: false });
  assert.deepEqual(calls.find((c) => c.name === "review.update")!.args, {
    where: { id: 7 },
    data: { is_hidden: true },
  });
  assert.ok(calls.some((c) => c.name === "reviewReport.updateMany"));
  assert.ok(!calls.some((c) => c.name === "review.delete"));
});

test("admin moderate validates action and review existence", async () => {
  const token = await mintToken({ groups: ["admin"] });
  const bad = await moderate.POST(
    req("/api/admin/moderate", { method: "POST", token, body: { review_id: 7, action: "nuke" } }),
  );
  assert.equal(bad.status, 400);
  const missing = await moderate.POST(
    req("/api/admin/moderate", { method: "POST", token, body: { review_id: 404, action: "hide" } }),
  );
  assert.equal(missing.status, 404);
});
