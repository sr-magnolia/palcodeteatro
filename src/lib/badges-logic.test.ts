import assert from "node:assert/strict";
import { test } from "node:test";
import { buildStops, evaluateBadges, isPassportMapActive, type PassportEntry } from "./badges-logic";

const e = (over: Partial<PassportEntry> = {}): PassportEntry => ({
  play_id: 1,
  country: "Mexico",
  city: "Mexico City",
  is_alternative_venue: false,
  ...over,
});

test("first performance in New York unlocks Broadway Debut", () => {
  assert.deepEqual(evaluateBadges([e({ country: "USA", city: "Nueva York" })]), ["broadway-debut"]);
  assert.deepEqual(evaluateBadges([e()]), []);
});

test("alternative venue unlocks Foro Alternativo", () => {
  assert.ok(evaluateBadges([e({ is_alternative_venue: true })]).includes("foro-alternativo"));
});

test("three countries unlock Espectador Global (aliases collapse)", () => {
  const two = [e(), e({ country: "México" }), e({ country: "USA", city: "Chicago" })];
  assert.ok(!evaluateBadges(two).includes("espectador-global"));
  const three = [...two, e({ country: "Francia", city: "Paris" })];
  assert.ok(evaluateBadges(three).includes("espectador-global"));
});

test("same play in two countries unlocks Productor Viajero", () => {
  const entries = [e({ play_id: 7 }), e({ play_id: 7, country: "Spain", city: "Madrid" })];
  assert.ok(evaluateBadges(entries).includes("productor-viajero"));
  assert.ok(!evaluateBadges([e({ play_id: 1 }), e({ play_id: 2, country: "Spain" })]).includes("productor-viajero"));
});

test("50 performances unlock Palco Veterano", () => {
  assert.ok(!evaluateBadges(Array.from({ length: 49 }, () => e())).includes("palco-veterano"));
  assert.ok(evaluateBadges(Array.from({ length: 50 }, () => e())).includes("palco-veterano"));
});

test("map activates only with more than one country or city", () => {
  assert.equal(isPassportMapActive([e(), e()]), false);
  assert.equal(isPassportMapActive([e(), e({ city: "Guadalajara" })]), true);
  assert.equal(isPassportMapActive([e(), e({ country: "Spain", city: "Madrid" })]), true);
});

test("buildStops groups by city and resolves coordinates", () => {
  const stops = buildStops([e(), e(), e({ country: "USA", city: "NYC" })]);
  assert.equal(stops.length, 2);
  assert.equal(stops[0].count, 2);
  assert.ok(stops[1].coords);
});
