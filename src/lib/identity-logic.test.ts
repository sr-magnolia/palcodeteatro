import assert from "node:assert/strict";
import { test } from "node:test";
import { thousandTimesLockedUntil, weekWindowStart } from "./identity-logic";

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);

test("no previous choice is never locked", () => {
  assert.equal(thousandTimesLockedUntil(null, d("2025-01-10")), null);
});

test("choice changed less than 30 days ago is locked until day 30", () => {
  const until = thousandTimesLockedUntil(d("2025-01-01"), d("2025-01-30"));
  assert.equal(until?.toISOString().slice(0, 10), "2025-01-31");
});

test("choice changed 30 days ago or more can be changed", () => {
  assert.equal(thousandTimesLockedUntil(d("2025-01-01"), d("2025-01-31")), null);
  assert.equal(thousandTimesLockedUntil(d("2025-01-01"), d("2025-03-01")), null);
});

test("weekly window starts 7 days back", () => {
  assert.equal(weekWindowStart(d("2025-01-10")).toISOString().slice(0, 10), "2025-01-03");
});
