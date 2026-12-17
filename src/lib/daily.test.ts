import assert from "node:assert/strict";
import { test } from "node:test";
import { pickQuestionId } from "./daily";

const IDS = [1, 2, 3, 4, 5, 6, 7, 8];

test("pickQuestionId returns null for an empty pool", () => {
  assert.equal(pickQuestionId([], "es"), null);
});

test("pickQuestionId is stable within a UTC day and independent of id order", () => {
  const morning = new Date("2030-05-01T00:00:01Z");
  const night = new Date("2030-05-01T23:59:59Z");
  const pick = pickQuestionId(IDS, "es", morning);
  assert.ok(pick !== null && IDS.includes(pick));
  assert.equal(pickQuestionId(IDS, "es", night), pick);
  assert.equal(pickQuestionId([...IDS].reverse(), "es", morning), pick);
});

test("pickQuestionId varies across days and covers most of the pool", () => {
  const seen = new Set<number>();
  for (let d = 1; d <= 60; d++) {
    const day = new Date(Date.UTC(2030, 0, d));
    seen.add(pickQuestionId(IDS, "es", day) as number);
  }
  assert.ok(seen.size >= 6, `expected variety, got ${[...seen]}`);
});

test("pickQuestionId only changes when the new question wins the day", () => {
  let changed = 0;
  for (let d = 1; d <= 100; d++) {
    const day = new Date(Date.UTC(2030, 0, d));
    if (pickQuestionId(IDS, "es", day) !== pickQuestionId([...IDS, 9], "es", day)) changed++;
  }
  // Expected about 100 / 9 days; far below "every day".
  assert.ok(changed < 30, `pick changed on ${changed} of 100 days`);
});
