import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCardRequest } from "./cards-logic";
import { computeWrapped, wrappedCardMetadata, yearRange } from "./wrapped-logic";

test("computeWrapped totals, countries, favorite genre and top-rated play", () => {
  const s = computeWrapped(
    2025,
    [
      { country: "México", genre: "Drama" },
      { country: "México", genre: "Comedia" },
      { country: "España", genre: "Drama" },
      { country: null, genre: null },
    ],
    [
      { production_title: "Hamlet", score: 4.5, created_at: "2025-02-01T00:00:00Z" },
      { production_title: "Yerma", score: 5, created_at: "2025-03-01T00:00:00Z" },
    ],
  );
  assert.equal(s.total_plays, 4);
  assert.deepEqual(s.countries, ["España", "México"]);
  assert.equal(s.favorite_genre, "Drama");
  assert.deepEqual(s.top_rated, { title: "Yerma", score: 5 });
});

test("computeWrapped handles an empty year", () => {
  const s = computeWrapped(2025, [], []);
  assert.deepEqual(s, {
    year: 2025,
    total_plays: 0,
    countries: [],
    favorite_genre: null,
    top_rated: null,
  });
});

test("yearRange covers exactly one calendar year", () => {
  const { start, end } = yearRange(2025);
  assert.equal(start.toISOString(), "2025-01-01T00:00:00.000Z");
  assert.equal(end.toISOString(), "2026-01-01T00:00:00.000Z");
});

test("wrapped metadata is accepted by the card request parser", () => {
  const stats = computeWrapped(2025, [{ country: "México", genre: "Drama" }], []);
  const r = parseCardRequest({ card_type: "wrapped", metadata: wrappedCardMetadata(stats) });
  assert.ok(r.ok);
});
