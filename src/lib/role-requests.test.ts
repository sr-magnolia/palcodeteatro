import assert from "node:assert/strict";
import { test } from "node:test";
import { HttpError } from "./api";
import { validateDecision, validateRoleRequest } from "./role-requests";

test("validateRoleRequest accepts actor/producer with optional message", () => {
  assert.deepEqual(validateRoleRequest({ role: "actor" }), { role: "actor", message: null });
  assert.deepEqual(validateRoleRequest({ role: "producer", message: " hola " }), {
    role: "producer",
    message: "hola",
  });
});

test("validateRoleRequest rejects admin/spectator and unknown fields", () => {
  assert.throws(() => validateRoleRequest({ role: "admin" }), HttpError);
  assert.throws(() => validateRoleRequest({ role: "spectator" }), HttpError);
  assert.throws(() => validateRoleRequest({ role: "actor", extra: 1 }), HttpError);
});

test("validateDecision requires a positive integer id and approve|reject", () => {
  assert.deepEqual(validateDecision({ request_id: 3, decision: "approve" }), {
    request_id: 3,
    decision: "approve",
  });
  assert.throws(() => validateDecision({ request_id: 0, decision: "approve" }), HttpError);
  assert.throws(() => validateDecision({ request_id: 1, decision: "maybe" }), HttpError);
});
