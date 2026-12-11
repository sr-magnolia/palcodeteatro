import assert from "node:assert/strict";
import { test } from "node:test";
import { isInActiveSeason, seasonPlayIds, seasonProgress } from "./season-logic";

const now = new Date("2025-06-15T00:00:00Z");
const d = (s: string) => new Date(s);

test("ended and undated productions are outside the active season", () => {
  assert.equal(isInActiveSeason({ play_id: 1, start_date: d("2025-01-01"), end_date: d("2025-02-01") }, now), false);
  assert.equal(isInActiveSeason({ play_id: 1, start_date: null, end_date: null }, now), false);
  assert.equal(isInActiveSeason({ play_id: 1, start_date: d("2025-06-01"), end_date: null }, now), true);
  assert.equal(isInActiveSeason({ play_id: 1, start_date: d("2025-09-01"), end_date: d("2025-10-01") }, now), true);
});

test("season plays are deduplicated by play", () => {
  const ps = [
    { play_id: 1, start_date: d("2025-06-01"), end_date: d("2025-07-01") },
    { play_id: 1, start_date: d("2025-06-01"), end_date: d("2025-08-01") },
    { play_id: 2, start_date: d("2025-01-01"), end_date: d("2025-02-01") },
  ];
  assert.deepEqual(seasonPlayIds(ps, now), [1]);
});

test("progress increases when a new season play is seen", () => {
  assert.deepEqual(seasonProgress([1, 2, 3], [9]), { total: 3, seen: 0, remaining: 3 });
  assert.deepEqual(seasonProgress([1, 2, 3], [9, 2]), { total: 3, seen: 1, remaining: 2 });
  assert.deepEqual(seasonProgress([1, 2, 3], [1, 2, 3, 2]), { total: 3, seen: 3, remaining: 0 });
  assert.deepEqual(seasonProgress([], [1]), { total: 0, seen: 0, remaining: 0 });
});
