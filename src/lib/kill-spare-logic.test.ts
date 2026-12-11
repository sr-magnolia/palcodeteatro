import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { checkBallot, pickRandom } from "./kill-spare-logic";

describe("pickRandom", () => {
  it("returns distinct items taken from the input", () => {
    const src = [1, 2, 3, 4, 5, 6, 7];
    const out = pickRandom(src, 4);
    assert.equal(out.length, 4);
    assert.equal(new Set(out).size, 4);
    assert.ok(out.every((n) => src.includes(n)));
    assert.deepEqual(src, [1, 2, 3, 4, 5, 6, 7]);
  });
  it("returns everything when fewer items than requested", () => {
    assert.equal(pickRandom([1, 2], 4).length, 2);
  });
});

describe("checkBallot", () => {
  const round = [10, 20, 30, 40];
  it("accepts 1 kill and 3 spare covering the round", () => {
    const r = checkBallot(round, 10, [20, 30, 40]);
    assert.ok(r.ok);
    if (r.ok) assert.equal(r.votes.filter((v) => v.vote === "kill").length, 1);
  });
  it("rejects wrong spare count", () => {
    assert.equal(checkBallot(round, 10, [20, 30]).ok, false);
    assert.equal(checkBallot(round, 10, [20, 30, 40, 40]).ok, false);
  });
  it("rejects repeated productions", () => {
    assert.equal(checkBallot(round, 10, [10, 30, 40]).ok, false);
    assert.equal(checkBallot(round, 10, [20, 20, 40]).ok, false);
  });
  it("rejects productions outside the round", () => {
    assert.equal(checkBallot(round, 10, [20, 30, 99]).ok, false);
  });
  it("rejects non-integer kill", () => {
    assert.equal(checkBallot(round, "10", [20, 30, 40]).ok, false);
  });
});
