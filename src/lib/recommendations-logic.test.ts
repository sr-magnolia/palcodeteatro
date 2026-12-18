import assert from "node:assert/strict";
import { test } from "node:test";
import {
  countCommonChoices,
  hasHighAffinity,
  likedGenreWeights,
  rankByPopularity,
  rankCandidates,
  type Candidate,
  type GameChoices,
  type TasteProfile,
} from "./recommendations-logic";

const cand = (id: number, over: Partial<Candidate> = {}): Candidate => ({
  id,
  play_id: id,
  genre: "drama",
  company_ids: [],
  region: "mx",
  popularity: 0,
  ...over,
});

const taste = (over: Partial<TasteProfile> = {}): TasteProfile => ({
  genreWeights: new Map(),
  companyIds: new Set(),
  region: null,
  seenProductionIds: new Set(),
  seenPlayIds: new Set(),
  affinityPlayIds: new Set(),
  ...over,
});

const games = (over: Partial<GameChoices> = {}): GameChoices => ({
  dream_role: { play_id: 1, character: "Hamlet" },
  thousand_times: 2,
  would_live_in: 3,
  ...over,
});

test("only genres rated >= 3.5 count", () => {
  const w = likedGenreWeights([
    { genre: "drama", score: 3.5 },
    { genre: "drama", score: 4 },
    { genre: "comedia", score: 3 },
    { genre: "musical", score: null },
  ]);
  assert.deepEqual([...w], [["drama", 2]]);
});

test("recommendations never include productions or plays already in the diary", () => {
  const candidates = Array.from({ length: 20 }, (_, i) => cand(i + 1, { popularity: i }));
  const ranked = rankCandidates(
    [...candidates, cand(99, { play_id: 5 })],
    taste({ seenProductionIds: new Set([1, 2, 3, 4, 5]), seenPlayIds: new Set([5, 6, 7]) }),
    50,
  );
  const ids = ranked.map((r) => r.candidate.id);
  for (const seen of [1, 2, 3, 4, 5, 6, 7, 99]) assert.ok(!ids.includes(seen));
  assert.equal(ids.length, 13);
});

test("liked genre, company, region and affinity picks outrank popularity", () => {
  const ranked = rankCandidates(
    [
      cand(1, { popularity: 100, genre: "farsa", region: "us" }),
      cand(2, { genre: "drama", company_ids: [9], region: "mx" }),
    ],
    taste({ genreWeights: new Map([["drama", 2]]), companyIds: new Set([9]), region: "mx" }),
  );
  assert.equal(ranked[0].candidate.id, 2);
  assert.deepEqual(ranked[0].reasons, ["genre", "company", "region"]);
  assert.deepEqual(ranked[1].reasons, ["popular"]);
});

test("default ranking is by popularity", () => {
  const ranked = rankByPopularity([cand(1, { popularity: 1 }), cand(2, { popularity: 5 })], 1);
  assert.deepEqual(ranked.map((r) => r.candidate.id), [2]);
});

test("high affinity needs >= 2 common choices", () => {
  assert.equal(countCommonChoices(games(), games()), 3);
  assert.ok(hasHighAffinity(games(), games({ would_live_in: 8 })));
  assert.ok(!hasHighAffinity(games(), games({ would_live_in: 8, thousand_times: 9 })));
  // Same play but another character is not the same dream role.
  assert.equal(
    countCommonChoices(games(), games({ dream_role: { play_id: 1, character: "Ofelia" }, thousand_times: null, would_live_in: null })),
    0,
  );
  assert.equal(countCommonChoices(games({ thousand_times: null }), games({ thousand_times: null })), 2);
});
