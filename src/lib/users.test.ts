/**
 * Example tests for ensureUser with a stubbed Prisma client (installed on
 * globalThis, which src/lib/prisma.ts reuses). No database needed.
 *
 * Validates: Requirements 4.5, 4.6, 4.7
 */

import assert from "node:assert/strict";
import { before, beforeEach, test } from "node:test";
import type { CognitoUser } from "./auth";
import { installFakePrisma } from "./test-support";

type Row = Record<string, unknown>;
type Call = { fn: string; arg: Row };

let calls: Call[] = [];
let existingRow: Row | null = null;
let takenUsernames = new Set<string>();

function p2002() {
  return Object.assign(new Error("Unique constraint failed"), { code: "P2002" });
}

const fakePrisma = {
  user: {
    findUnique: async (arg: Row) => {
      calls.push({ fn: "findUnique", arg });
      return existingRow;
    },
    create: async (arg: { data: Row }) => {
      calls.push({ fn: "create", arg });
      if (takenUsernames.has(arg.data.username as string)) throw p2002();
      return { id: 1, ...arg.data };
    },
    update: async (arg: { where: Row; data: Row }) => {
      calls.push({ fn: "update", arg });
      if (takenUsernames.has(arg.data.username as string)) throw p2002();
      return { ...existingRow, ...arg.data };
    },
  },
};

let ensureUser: typeof import("./users").ensureUser;

before(async () => {
  installFakePrisma(fakePrisma);
  ({ ensureUser } = await import("./users"));
});

beforeEach(() => {
  calls = [];
  existingRow = null;
  takenUsernames = new Set();
});

function makeUser(raw: Record<string, unknown>): CognitoUser {
  return {
    sub: "abcdef12-3456-7890-abcd-ef1234567890",
    email: "ana.lopez@example.com",
    username: "cog-user",
    groups: [],
    raw: { sub: "abcdef12-3456-7890-abcd-ef1234567890", ...raw } as CognitoUser["raw"],
  };
}

const creates = () => calls.filter((c) => c.fn === "create");

test("creates the row with names, composed display_name and preferred username", async () => {
  const row = await ensureUser(
    makeUser({ given_name: "Ana", family_name: "López", preferred_username: "AnaL" }),
  );
  assert.equal(row.username, "anal");
  assert.equal(row.first_name, "Ana");
  assert.equal(row.last_name, "López");
  assert.equal(row.display_name, "Ana López");
});

test("falls back to the derived username when the preferred one is taken (4.5)", async () => {
  takenUsernames.add("anal");
  const row = await ensureUser(
    makeUser({ given_name: "Ana", family_name: "López", preferred_username: "anal" }),
  );
  assert.equal(row.username, "analopez");
  assert.deepEqual(
    creates().map((c) => (c.arg as { data: Row }).data.username),
    ["anal", "analopez"],
  );
});

test("falls back to base-suffix when preferred and base are both taken", async () => {
  takenUsernames.add("anal").add("analopez");
  const row = await ensureUser(makeUser({ preferred_username: "anal" }));
  assert.equal(row.username, "analopez-abcdef");
});

test("returns an existing row with a username unchanged and writes nothing (4.6)", async () => {
  existingRow = { id: 7, username: "kept", display_name: "Old Name", first_name: null };
  const row = await ensureUser(
    makeUser({ given_name: "Ana", family_name: "López", preferred_username: "other" }),
  );
  assert.equal(row, existingRow);
  assert.equal(calls.filter((c) => c.fn !== "findUnique").length, 0);
});

test("legacy account without claims uses null names and the old display_name (4.7)", async () => {
  const row = await ensureUser(makeUser({}));
  assert.equal(row.first_name, null);
  assert.equal(row.last_name, null);
  assert.equal(row.display_name, "cog-user");
  assert.equal(row.username, "analopez");
});

test("only one name claim does not compose a display_name (4.7)", async () => {
  const row = await ensureUser(makeUser({ given_name: "Ana" }));
  assert.equal(row.first_name, "Ana");
  assert.equal(row.last_name, null);
  assert.equal(row.display_name, "cog-user");
});

test("existing row without username gets one via update, keeping other fields (4.6)", async () => {
  existingRow = { id: 9, username: null, display_name: "Old Name" };
  const row = await ensureUser(makeUser({}));
  assert.equal(row.username, "analopez");
  assert.equal(row.display_name, "Old Name");
  assert.equal(creates().length, 0);
});
