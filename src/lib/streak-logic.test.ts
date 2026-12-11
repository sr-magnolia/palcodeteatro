import assert from "node:assert/strict";
import { test } from "node:test";
import { activeThisWeek, applyActivity, effectiveStreak, weekStart } from "./streak-logic";

const d = (iso: string) => new Date(`${iso}T12:00:00Z`);
const iso = (x: Date) => x.toISOString().slice(0, 10);

test("weekStart returns the Monday (UTC)", () => {
  assert.equal(iso(weekStart(d("2025-01-05"))), "2024-12-30"); // Sunday
  assert.equal(iso(weekStart(d("2025-01-06"))), "2025-01-06"); // Monday
  assert.equal(iso(weekStart(d("2025-01-09"))), "2025-01-06");
});

test("first action starts the streak at 1", () => {
  assert.equal(applyActivity(null, d("2025-01-08")).current_streak, 1);
});

test("same-week actions do not increment", () => {
  const s1 = applyActivity(null, d("2025-01-06"));
  const s2 = applyActivity(s1, d("2025-01-12"));
  assert.equal(s2.current_streak, 1);
});

test("consecutive weeks increment, including across year boundary", () => {
  let s = applyActivity(null, d("2024-12-25"));
  s = applyActivity(s, d("2025-01-02"));
  s = applyActivity(s, d("2025-01-09"));
  assert.equal(s.current_streak, 3);
});

test("a skipped week resets the streak to 1", () => {
  let s = applyActivity(null, d("2025-01-06"));
  s = applyActivity(s, d("2025-01-13"));
  assert.equal(s.current_streak, 2);
  s = applyActivity(s, d("2025-01-27")); // week of 01-20 skipped
  assert.equal(s.current_streak, 1);
});

test("effectiveStreak shows 0 once a full week passes without activity", () => {
  const s = { current_streak: 4, last_activity_week: d("2025-01-06") };
  assert.equal(effectiveStreak(s, d("2025-01-08")), 4); // same week
  assert.equal(effectiveStreak(s, d("2025-01-15")), 4); // next week, still can continue
  assert.equal(effectiveStreak(s, d("2025-01-22")), 0); // two weeks later
  assert.equal(effectiveStreak(null, d("2025-01-22")), 0);
});

test("activeThisWeek", () => {
  const s = { current_streak: 1, last_activity_week: d("2025-01-06") };
  assert.equal(activeThisWeek(s, d("2025-01-12")), true);
  assert.equal(activeThisWeek(s, d("2025-01-13")), false);
});
