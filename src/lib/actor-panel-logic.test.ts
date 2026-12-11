import assert from "node:assert/strict";
import test from "node:test";
import { HttpError } from "@/lib/api";
import { mostFrequentFans, validateRecognition } from "@/lib/actor-panel-logic";

test("validateRecognition accepts a thanks with message", () => {
  assert.deepEqual(validateRecognition({ fan_user_id: 3, type: "public_thanks", message: " Gracias " }), {
    fan_user_id: 3,
    type: "public_thanks",
    message: "Gracias",
  });
});

test("validateRecognition allows a badge without message", () => {
  assert.equal(validateRecognition({ fan_user_id: 3, type: "badge" }).message, null);
});

test("validateRecognition rejects dm without message, bad type and unknown keys", () => {
  for (const body of [
    { fan_user_id: 3, type: "dm" },
    { fan_user_id: 3, type: "other", message: "x" },
    { fan_user_id: 0, type: "badge" },
    { fan_user_id: 3, type: "badge", extra: 1 },
  ]) {
    assert.throws(() => validateRecognition(body), HttpError);
  }
});

test("mostFrequentFans returns ties for the top count and nothing for empty input", () => {
  assert.deepEqual(mostFrequentFans([]), []);
  const fans = [{ id: 1, visits: 4 }, { id: 2, visits: 4 }, { id: 3, visits: 2 }];
  assert.deepEqual(mostFrequentFans(fans).map((f) => f.id), [1, 2]);
});
