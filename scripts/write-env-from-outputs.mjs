#!/usr/bin/env node
/**
 * Writes the Palco environment variables derived from `amplify_outputs.json`
 * into a dotenv-style target file.
 *
 * Usage:
 *   node scripts/write-env-from-outputs.mjs <target-file> [--outputs <path>]
 *
 *   node scripts/write-env-from-outputs.mjs .env.production   # CI
 *   node scripts/write-env-from-outputs.mjs .env.local        # Sandbox
 *
 * Variables written (names unchanged from the application contract):
 *   NEXT_PUBLIC_COGNITO_USER_POOL_ID, NEXT_PUBLIC_COGNITO_CLIENT_ID,
 *   COGNITO_REGION, COGNITO_USER_POOL_ID,
 *   S3_MEDIA_BUCKET, S3_MEDIA_REGION, S3_CARDS_BUCKET, S3_CARDS_REGION
 *
 * Lines already in the target file for any other variable are preserved.
 * Exits non-zero, naming the missing output key, when a required output is absent.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

/** Each variable maps to a dotted key path inside amplify_outputs.json. */
const MAPPING = [
  ["NEXT_PUBLIC_COGNITO_USER_POOL_ID", "auth.user_pool_id"],
  ["NEXT_PUBLIC_COGNITO_CLIENT_ID", "auth.user_pool_client_id"],
  ["COGNITO_REGION", "auth.aws_region"],
  ["COGNITO_USER_POOL_ID", "auth.user_pool_id"],
  // A single bucket serves both media (productions/*) and cards (cards/*).
  ["S3_MEDIA_BUCKET", "storage.bucket_name"],
  ["S3_MEDIA_REGION", "storage.aws_region"],
  ["S3_CARDS_BUCKET", "storage.bucket_name"],
  ["S3_CARDS_REGION", "storage.aws_region"],
];

function fail(message) {
  console.error(message);
  process.exit(1);
}

function parseArgs(argv) {
  let target;
  let outputs = "amplify_outputs.json";
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--outputs") {
      outputs = argv[++i];
      if (!outputs) fail("Missing value for --outputs");
    } else if (!target) {
      target = argv[i];
    } else {
      fail(`Unexpected argument: ${argv[i]}`);
    }
  }
  if (!target) {
    fail(
      "Usage: node scripts/write-env-from-outputs.mjs <target-file> [--outputs <path>]",
    );
  }
  return { target, outputs };
}

function lookup(obj, path) {
  let cur = obj;
  for (const part of path.split(".")) {
    if (cur === null || typeof cur !== "object" || !(part in cur)) return undefined;
    cur = cur[part];
  }
  return typeof cur === "string" && cur !== "" ? cur : undefined;
}

const { target, outputs } = parseArgs(process.argv.slice(2));
const outputsPath = resolve(outputs);
const targetPath = resolve(target);

if (!existsSync(outputsPath)) fail(`Outputs file not found: ${outputsPath}`);

let data;
try {
  data = JSON.parse(readFileSync(outputsPath, "utf8"));
} catch (err) {
  fail(`Cannot parse ${outputsPath}: ${err instanceof Error ? err.message : err}`);
}

const values = new Map();
for (const [name, keyPath] of MAPPING) {
  const value = lookup(data, keyPath);
  if (value === undefined) {
    fail(`Missing required output key: ${keyPath} (needed for ${name}) in ${outputsPath}`);
  }
  values.set(name, value);
}

// Update in place where the variable already exists, keep every other line.
const existing = existsSync(targetPath)
  ? readFileSync(targetPath, "utf8").split(/\r?\n/)
  : [];
if (existing.length > 0 && existing[existing.length - 1] === "") existing.pop();

const written = new Set();
const lines = existing.map((line) => {
  const m = /^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=/.exec(line);
  if (m && values.has(m[1])) {
    written.add(m[1]);
    return `${m[1]}=${values.get(m[1])}`;
  }
  return line;
});
for (const [name, value] of values) {
  if (!written.has(name)) lines.push(`${name}=${value}`);
}

writeFileSync(targetPath, lines.join("\n") + "\n");
console.log(`Wrote ${values.size} variables to ${targetPath}`);
