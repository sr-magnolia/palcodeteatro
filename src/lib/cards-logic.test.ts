import assert from "node:assert/strict";
import { test } from "node:test";
import { CARD_FORMATS, parseCardRequest } from "./cards-logic";

test("parseCardRequest accepts valid body and defaults to story", () => {
  const r = parseCardRequest({ card_type: "badge", metadata: { badge_name: "Primera función" } });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.value.formats, ["story"]);
});

test("parseCardRequest supports both formats", () => {
  const r = parseCardRequest({
    card_type: "playbill",
    metadata: { production_title: "Hamlet" },
    format: "both",
  });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.value.formats, ["story", "feed"]);
});

test("parseCardRequest rejects bad type, missing keys and bad format", () => {
  assert.equal(parseCardRequest({ card_type: "x", metadata: {} }).ok, false);
  assert.equal(parseCardRequest({ card_type: "wrapped", metadata: { year: 2025 } }).ok, false);
  assert.equal(
    parseCardRequest({ card_type: "badge", metadata: { badge_name: "a" }, format: "wide" }).ok,
    false,
  );
});

test("renderCardPng produces PNGs with the expected dimensions for all types and formats", async () => {
  const { renderCardPng } = await import("./cards");
  const metas = {
    wrapped: { year: "2025", total_plays: "42", top_production: "Hamlet" },
    playbill: { production_title: "Hamlet", theater: "Teatro Real", rating: "4.5" },
    game_result: { game_title: "Mil veces", result: "Hamlet" },
    badge: { badge_name: "Primera función" },
  } as const;
  for (const type of Object.keys(metas) as (keyof typeof metas)[]) {
    for (const format of ["story", "feed"] as const) {
      const png = await renderCardPng({
        type,
        metadata: metas[type],
        format,
        handle: "@maria",
        profileUrl: "https://palco.example/perfil/maria",
      });
      assert.equal(png.subarray(1, 4).toString(), "PNG");
      assert.equal(png.readUInt32BE(16), CARD_FORMATS[format].width);
      assert.equal(png.readUInt32BE(20), CARD_FORMATS[format].height);
    }
  }
});
