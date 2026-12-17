import assert from "node:assert/strict";
import { test } from "node:test";
import { pageItems, totalPagesFor } from "./pagination";

test("pageItems lists every page when there are few", () => {
  assert.deepEqual(pageItems(1, 1), [1]);
  assert.deepEqual(pageItems(2, 4), [1, 2, 3, 4]);
  assert.deepEqual(pageItems(1, 0), []);
});

test("pageItems collapses distant pages into gaps", () => {
  assert.deepEqual(pageItems(1, 10), [1, 2, "gap", 10]);
  assert.deepEqual(pageItems(5, 10), [1, "gap", 4, 5, 6, "gap", 10]);
  assert.deepEqual(pageItems(10, 10), [1, "gap", 9, 10]);
  assert.deepEqual(pageItems(4, 10), [1, 2, 3, 4, 5, "gap", 10]);
});

test("pageItems clamps an out-of-range current page", () => {
  assert.deepEqual(pageItems(99, 10), [1, "gap", 9, 10]);
});

test("totalPagesFor rounds up and is at least 1", () => {
  assert.equal(totalPagesFor(0, 10), 1);
  assert.equal(totalPagesFor(10, 10), 1);
  assert.equal(totalPagesFor(11, 10), 2);
  assert.equal(totalPagesFor(41, 20), 3);
});
