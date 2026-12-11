import assert from "node:assert/strict";
import { test } from "node:test";
import { bucketByRegion, fillWeeks, lastWeekStarts, weekStartUtc } from "./metrics-logic";

test("weekStartUtc returns the Monday of the week", () => {
  assert.equal(weekStartUtc(new Date("2025-01-05T12:00:00Z")), "2024-12-30"); // Sunday
  assert.equal(weekStartUtc(new Date("2025-01-06T00:00:00Z")), "2025-01-06"); // Monday
});

test("lastWeekStarts returns 12 consecutive weeks ending in the current one", () => {
  const weeks = lastWeekStarts(new Date("2025-03-12T10:00:00Z"));
  assert.equal(weeks.length, 12);
  assert.equal(weeks[11], "2025-03-10");
  assert.equal(weeks[10], "2025-03-03");
});

test("fillWeeks fills missing weeks with zero", () => {
  const out = fillWeeks([{ week_start: "2025-03-10", count: 4 }], new Date("2025-03-12T00:00:00Z"));
  assert.deepEqual(out[11], { week_start: "2025-03-10", count: 4 });
  assert.equal(out[0].count, 0);
});

test("bucketByRegion groups countries into mx / us / intl", () => {
  const out = bucketByRegion([
    { country: "méxico", count: 3 },
    { country: "mx", count: 2 },
    { country: "usa", count: 1 },
    { country: "spain", count: 7 },
    { country: null, count: 1 },
  ]);
  assert.deepEqual(out, [
    { region: "mx", count: 5 },
    { region: "us", count: 1 },
    { region: "intl", count: 8 },
  ]);
});
