/**
 * Tours and performances: time zone handling, date rules and the write endpoints
 * (auth contract + validation). Prisma is a fake on globalThis; no database needed.
 */
import assert from "node:assert/strict";
import { before, test } from "node:test";
import { NextRequest } from "next/server";
import { installFakePrisma, setupTestAuth } from "./test-support";
import { assertTicketing, isValidTimeZone, parseStartsAt, rangesOverlap, zonedLocalToUtc } from "./schedule-logic";
import { validatePerformance, validateTour } from "./schedule-validation";
import { validateProduction, validateTheater } from "./catalog-validation";

const d = (s: string) => new Date(s);

// --- pure logic -------------------------------------------------------------
test("zonedLocalToUtc applies the zone's offset, including daylight saving", () => {
  // Mexico City has been UTC-6 all year since 2022.
  assert.equal(zonedLocalToUtc("2026-03-14T20:00", "America/Mexico_City")?.toISOString(), "2026-03-15T02:00:00.000Z");
  // New York: EDT (UTC-4) in March after the 8th, EST (UTC-5) in January.
  assert.equal(zonedLocalToUtc("2026-03-14T20:00", "America/New_York")?.toISOString(), "2026-03-15T00:00:00.000Z");
  assert.equal(zonedLocalToUtc("2026-01-14T20:00", "America/New_York")?.toISOString(), "2026-01-15T01:00:00.000Z");
  // London: BST (UTC+1) in summer.
  assert.equal(zonedLocalToUtc("2026-07-01T19:30", "Europe/London")?.toISOString(), "2026-07-01T18:30:00.000Z");
});

test("zonedLocalToUtc rejects impossible dates and bad formats", () => {
  assert.equal(zonedLocalToUtc("2026-02-31T20:00", "America/Mexico_City"), null);
  assert.equal(zonedLocalToUtc("2026-03-14T25:00", "America/Mexico_City"), null);
  assert.equal(zonedLocalToUtc("14/03/2026 20:00", "America/Mexico_City"), null);
});

test("isValidTimeZone", () => {
  assert.equal(isValidTimeZone("America/Mexico_City"), true);
  assert.equal(isValidTimeZone("Mars/Olympus_Mons"), false);
});

test("parseStartsAt: an explicit offset wins, a bare time needs the theater zone", () => {
  assert.equal(parseStartsAt("2026-03-14T20:00:00-06:00", null).toISOString(), "2026-03-15T02:00:00.000Z");
  assert.equal(parseStartsAt("2026-03-15T02:00:00Z", "Europe/London").toISOString(), "2026-03-15T02:00:00.000Z");
  assert.equal(parseStartsAt("2026-03-14T20:00", "America/Mexico_City").toISOString(), "2026-03-15T02:00:00.000Z");
  assert.throws(() => parseStartsAt("2026-03-14T20:00", null), /time zone/);
  assert.throws(() => parseStartsAt("tomorrow night", "America/Mexico_City"), /ISO 8601/);
});

test("rangesOverlap treats the ends as inclusive and open ends as unbounded", () => {
  assert.equal(rangesOverlap(d("2026-01-01"), d("2026-01-31"), d("2026-01-31"), d("2026-02-10")), true);
  assert.equal(rangesOverlap(d("2026-01-01"), d("2026-01-30"), d("2026-01-31"), d("2026-02-10")), false);
  assert.equal(rangesOverlap(d("2026-01-01"), null, d("2030-01-01"), d("2030-02-01")), true);
});

test("assertTicketing needs a currency for prices and an ordered range", () => {
  assert.throws(() => assertTicketing({ price_min: 100, price_max: null, currency: null }), /currency/);
  assert.throws(() => assertTicketing({ price_min: 300, price_max: 100, currency: "MXN" }), /price_max/);
  assert.doesNotThrow(() => assertTicketing({ price_min: 100, price_max: 300, currency: "MXN" }));
  assert.doesNotThrow(() => assertTicketing({ price_min: null, price_max: null, currency: null }));
});

// --- validation -------------------------------------------------------------
test("validateTour requires play_id and name and orders the dates", () => {
  assert.throws(() => validateTour({ name: "Gira" }, false), /play_id/);
  assert.throws(() => validateTour({ play_id: 1 }, false), /name/);
  assert.throws(
    () => validateTour({ play_id: 1, name: "Gira", start_date: "2026-05-01", end_date: "2026-04-01" }, false),
    /end_date/,
  );
  assert.throws(() => validateTour({ play_id: 1, name: "Gira", status: "done" }, false), /status/);
  assert.equal(validateTour({ play_id: 1, name: " Gira Nacional 2026 " }, false).name, "Gira Nacional 2026");
});

test("validatePerformance converts bare times with the theater zone and checks status", () => {
  const ok = validatePerformance({ starts_at: "2026-03-14T20:00", hall: "Sala 1" }, false, "America/Mexico_City");
  assert.equal(ok.starts_at?.toISOString(), "2026-03-15T02:00:00.000Z");
  assert.throws(() => validatePerformance({}, false, null), /starts_at/);
  assert.throws(() => validatePerformance({ starts_at: "2026-03-14T20:00Z", status: "x" }, false, null), /status/);
  assert.throws(() => validatePerformance({ starts_at: "2026-03-14T20:00Z", extra: 1 }, false, null), /Unknown/);
});

test("validateProduction accepts tour and ticketing fields and rejects unsafe links", () => {
  const base = { play_id: 1, country: "México", city: "Puebla", language: "es" };
  const { data } = validateProduction(
    { ...base, tour_id: 3, tour_order: 2, price_min: 150, price_max: 450.5, currency: "mxn", ticket_url: "https://boletos.example/obra" },
    false,
  );
  assert.equal(data.currency, "MXN");
  assert.equal(data.tour_order, 2);
  assert.throws(() => validateProduction({ ...base, ticket_url: "javascript:alert(1)" }, false), /URL/);
  assert.throws(() => validateProduction({ ...base, price_min: -1 }, false), /price_min/);
  assert.throws(() => validateProduction({ ...base, price_min: 10.123 }, false), /price_min/);
  assert.throws(() => validateProduction({ ...base, currency: "PESOS" }, false), /currency/);
  assert.throws(() => validateProduction({ ...base, status: "finished" }, false), /status/);
});

test("validateTheater checks the IANA time zone", () => {
  assert.equal(validateTheater({ timezone: "America/Tijuana" }, true).timezone, "America/Tijuana");
  assert.throws(() => validateTheater({ timezone: "Mexico/Nowhere" }, true), /timezone/);
});

// --- endpoints --------------------------------------------------------------
type Ctx = { params: Promise<{ id: string }> };
type Route = {
  GET?: (req: NextRequest, ctx: Ctx) => Promise<Response>;
  POST?: (req: NextRequest, ctx: Ctx) => Promise<Response>;
  PUT?: (req: NextRequest, ctx: Ctx) => Promise<Response>;
  DELETE?: (req: NextRequest, ctx: Ctx) => Promise<Response>;
};

const created: { name: string; args: unknown }[] = [];
let theaterTimeZone: string | null = "America/Mexico_City";
let createError: unknown = null;
let productionCreatedBy = "someone-else";

const fakePrisma = {
  production: {
    findUnique: async () => ({
      id: 1,
      created_by_sub: productionCreatedBy,
      theater: { timezone: theaterTimeZone },
      companies: [],
    }),
  },
  performance: {
    findUnique: async ({ where }: { where: { id: number } }) =>
      where.id === 5 ? { id: 5, production_id: 1 } : null,
    create: async (args: unknown) => {
      if (createError) throw createError;
      created.push({ name: "performance.create", args });
      return { id: 9 };
    },
    update: async (args: unknown) => {
      created.push({ name: "performance.update", args });
      return { id: 5 };
    },
    delete: async (args: unknown) => {
      created.push({ name: "performance.delete", args });
      return { id: 5 };
    },
  },
  tour: {
    findUnique: async () => ({ id: 2, play_id: 1, start_date: null, end_date: null }),
    create: async (args: unknown) => {
      created.push({ name: "tour.create", args });
      return { id: 2 };
    },
    delete: async (args: unknown) => {
      created.push({ name: "tour.delete", args });
      return { id: 2 };
    },
  },
  play: { findUnique: async ({ where }: { where: { id: number } }) => (where.id === 1 ? { id: 1, photo_key: null } : null) },
  user: { findUnique: async () => ({ id: 1, username: "tester" }) },
  companyMember: { findFirst: async () => null },
  $transaction: async (fn: (tx: unknown) => Promise<unknown>) => fn(fakePrisma),
};

let mintToken: (o?: { sub?: string; groups?: string[] }) => Promise<string>;
let performances: Route;
let performanceById: Route;
let tours: Route;
let tourById: Route;

const ctx = (id: string): Ctx => ({ params: Promise.resolve({ id }) });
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
  performances = (await import("@/app/api/productions/[id]/performances/route")) as never;
  performanceById = (await import("@/app/api/performances/[id]/route")) as never;
  tours = (await import("@/app/api/tours/route")) as never;
  tourById = (await import("@/app/api/tours/[id]/route")) as never;
});

const post = (token: string | undefined, body: unknown) =>
  performances.POST!(req("/api/productions/1/performances", { method: "POST", token, body }), ctx("1"));

test("POST performance: 401 without token, 403 for a spectator", async () => {
  assert.equal((await post(undefined, { starts_at: "2026-03-14T20:00" })).status, 401);
  const token = await mintToken({ groups: ["spectator"] });
  assert.equal((await post(token, { starts_at: "2026-03-14T20:00" })).status, 403);
  assert.equal(created.length, 0);
});

test("POST performance: a producer who does not produce it gets 403", async () => {
  productionCreatedBy = "someone-else";
  const token = await mintToken({ sub: "producer-1", groups: ["producer"] });
  assert.equal((await post(token, { starts_at: "2026-03-14T20:00" })).status, 403);
  assert.equal(created.length, 0);
});

test("POST performance: the producer who created the production can add one, read in the theater zone", async () => {
  productionCreatedBy = "producer-2";
  const token = await mintToken({ sub: "producer-2", groups: ["producer"] });
  const res = await post(token, { starts_at: "2026-03-14T20:00", hall: "Sala Principal" });
  assert.equal(res.status, 201);
  const args = created.at(-1)?.args as { data: { starts_at: Date; hall: string; production_id: number } };
  assert.equal(args.data.starts_at.toISOString(), "2026-03-15T02:00:00.000Z");
  assert.equal(args.data.hall, "Sala Principal");
  assert.equal(args.data.production_id, 1);
});

test("POST performance: a bare time needs a theater time zone (400), an offset works", async () => {
  const token = await mintToken({ sub: "admin-1", groups: ["admin"] });
  theaterTimeZone = null;
  assert.equal((await post(token, { starts_at: "2026-03-14T20:00" })).status, 400);
  assert.equal((await post(token, { starts_at: "2026-03-14T20:00:00-06:00" })).status, 201);
  theaterTimeZone = "America/Mexico_City";
});

test("POST performance: a duplicate date and time is a 409", async () => {
  const token = await mintToken({ sub: "admin-1", groups: ["admin"] });
  createError = Object.assign(new Error("unique"), { code: "P2002" });
  assert.equal((await post(token, { starts_at: "2026-03-14T20:00" })).status, 409);
  createError = null;
});

test("PUT/DELETE performance: 404 for an unknown id, admin can cancel and delete", async () => {
  const token = await mintToken({ sub: "admin-1", groups: ["admin"] });
  const missing = await performanceById.PUT!(req("/api/performances/77", { method: "PUT", token, body: { status: "cancelled" } }), ctx("77"));
  assert.equal(missing.status, 404);
  const put = await performanceById.PUT!(req("/api/performances/5", { method: "PUT", token, body: { status: "cancelled" } }), ctx("5"));
  assert.equal(put.status, 200);
  assert.deepEqual((created.at(-1)?.args as { data: unknown }).data, { status: "cancelled" });
  const del = await performanceById.DELETE!(req("/api/performances/5", { method: "DELETE", token }), ctx("5"));
  assert.equal(del.status, 204);
  const empty = await performanceById.PUT!(req("/api/performances/5", { method: "PUT", token, body: {} }), ctx("5"));
  assert.equal(empty.status, 400);
});

test("POST /api/tours: 401, 403 and validation, then creation by an admin", async () => {
  const body = { play_id: 1, name: "Gira Nacional 2026", start_date: "2026-03-01", end_date: "2026-06-30" };
  assert.equal((await tours.POST!(req("/api/tours", { method: "POST", body }), ctx("0"))).status, 401);
  const spectator = await mintToken({ groups: ["spectator"] });
  assert.equal((await tours.POST!(req("/api/tours", { method: "POST", token: spectator, body }), ctx("0"))).status, 403);
  const admin = await mintToken({ sub: "admin-1", groups: ["admin"] });
  assert.equal((await tours.POST!(req("/api/tours", { method: "POST", token: admin, body: { play_id: 1 } }), ctx("0"))).status, 400);
  assert.equal((await tours.POST!(req("/api/tours", { method: "POST", token: admin, body: { ...body, play_id: 404 } }), ctx("0"))).status, 404);
  const ok = await tours.POST!(req("/api/tours", { method: "POST", token: admin, body }), ctx("0"));
  assert.equal(ok.status, 201);
  assert.equal((created.at(-1)?.args as { data: { created_by_sub: string } }).data.created_by_sub, "admin-1");
});

test("DELETE /api/tours/[id] needs an editor and answers 204", async () => {
  assert.equal((await tourById.DELETE!(req("/api/tours/2", { method: "DELETE" }), ctx("2"))).status, 401);
  const admin = await mintToken({ sub: "admin-1", groups: ["admin"] });
  assert.equal((await tourById.DELETE!(req("/api/tours/2", { method: "DELETE", token: admin }), ctx("2"))).status, 204);
});
