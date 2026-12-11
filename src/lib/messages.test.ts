import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

function load(locale: string): Record<string, unknown> {
  return JSON.parse(readFileSync(join(process.cwd(), "messages", `${locale}.json`), "utf8"));
}

function flattenKeys(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return [prefix];
  return Object.entries(value).flatMap(([k, v]) => flattenKeys(v, prefix ? `${prefix}.${k}` : k));
}

// Validates: Requirements 6.2
test("auth namespace has identical key sets in es.json and en.json", () => {
  const es = load("es").auth;
  const en = load("en").auth;
  assert.ok(es && typeof es === "object", "es.json must define auth");
  assert.ok(en && typeof en === "object", "en.json must define auth");
  assert.deepEqual(flattenKeys(es).sort(), flattenKeys(en).sort());
});
