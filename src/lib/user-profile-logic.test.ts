import assert from "node:assert/strict";
import { test } from "node:test";
import fc from "fast-check";
import {
  NAME_MAX_LENGTH,
  USERNAME_PATTERN,
  buildSignUpAttributes,
  normalizeUsername,
  profileFromClaims,
  usernameCandidates,
  validateName,
} from "./user-profile-logic";

const RUNS = { numRuns: 100 };

// ---------------------------------------------------------------------------
// Property 1: Name validation
// ---------------------------------------------------------------------------

// Mix of arbitrary strings, whitespace-only, padded and over-long strings so
// every branch (empty, ok, too_long) and the boundary at 60 are exercised.
const ws = fc.stringMatching(/^[ \t\n\r\u00a0\u2003]{0,8}$/);
const nameInput = fc.oneof(
  fc.string({ maxLength: 120 }),
  ws,
  fc.tuple(ws, fc.string({ minLength: 1, maxLength: 80 }), ws).map(([a, b, c]) => a + b + c),
  fc.integer({ min: 55, max: 66 }).chain((n) =>
    fc.tuple(ws, fc.string({ unit: "grapheme-ascii", minLength: n, maxLength: n }), ws).map(([a, b, c]) => a + b + c),
  ),
);

test("Feature: registro-nombre-apellido, Property 1: Name validation", () => {
  fc.assert(
    fc.property(nameInput, (s) => {
      const trimmed = s.trim();
      const result = validateName(s);
      if (trimmed.length === 0) {
        assert.deepEqual(result, { ok: false, error: "empty" });
      } else if (trimmed.length > NAME_MAX_LENGTH) {
        assert.deepEqual(result, { ok: false, error: "too_long" });
      } else {
        assert.deepEqual(result, { ok: true, value: trimmed });
      }
    }),
    RUNS,
  );
});

// ---------------------------------------------------------------------------
// Property 2: Username normalization
// ---------------------------------------------------------------------------

const usernameChars = "abcABC019_-. @ñ\t";
const usernameInput = fc.oneof(
  fc.string({ maxLength: 40 }),
  fc.stringMatching(/^[ \t]{0,3}[a-zA-Z0-9_-]{0,34}[ \t]{0,3}$/),
  fc.array(fc.constantFrom(...usernameChars), { maxLength: 35 }).map((a) => a.join("")),
);

test("Feature: registro-nombre-apellido, Property 2: Username normalization", () => {
  fc.assert(
    fc.property(usernameInput, (s) => {
      const expected = s.trim().toLowerCase();
      const result = normalizeUsername(s);
      if (USERNAME_PATTERN.test(expected)) {
        assert.equal(result, expected);
        assert.equal(normalizeUsername(result as string), result);
      } else {
        assert.equal(result, null);
      }
    }),
    RUNS,
  );
});

// ---------------------------------------------------------------------------
// Property 3: Sign-up attributes
// ---------------------------------------------------------------------------

const padding = fc.stringMatching(/^[ \t]{0,3}$/);
const paddedEmail = fc
  .tuple(padding, fc.emailAddress(), padding)
  .map(([a, b, c]) => a + b + c);
const paddedName = fc
  .tuple(padding, fc.string({ unit: "grapheme-ascii", minLength: 1, maxLength: 60 }), padding)
  .filter(([, b]) => b.trim().length > 0)
  .map(([a, b, c]) => a + b + c);
// Username is either blank (empty / whitespace) or valid once trimmed and lowercased
// (invalid non-empty usernames are rejected by the form before reaching this helper).
const signUpUsername = fc.oneof(
  padding,
  fc
    .tuple(padding, fc.stringMatching(/^[a-zA-Z0-9_-]{3,30}$/), padding)
    .map(([a, b, c]) => a + b + c),
);

test("Feature: registro-nombre-apellido, Property 3: Sign-up attributes", () => {
  fc.assert(
    fc.property(paddedEmail, paddedName, paddedName, signUpUsername, (email, firstName, lastName, username) => {
      const attrs = buildSignUpAttributes({ email, firstName, lastName, username });
      assert.equal(attrs.email, email.trim());
      assert.equal(attrs.given_name, firstName.trim());
      assert.equal(attrs.family_name, lastName.trim());
      const expectedKeys = ["email", "given_name", "family_name"];
      if (username.trim() !== "") {
        assert.equal(attrs.preferred_username, normalizeUsername(username));
        expectedKeys.push("preferred_username");
      }
      assert.deepEqual(Object.keys(attrs).sort(), expectedKeys.sort());
    }),
    RUNS,
  );
});

// ---------------------------------------------------------------------------
// Property 4: Profile from claims
// ---------------------------------------------------------------------------

// Each claim is absent, a non-string value, a blank/whitespace string, or a padded string.
const claimValue = fc.oneof(
  fc.constant(undefined),
  fc.constant(null),
  fc.integer(),
  fc.boolean(),
  padding,
  fc.string({ maxLength: 40 }),
  fc.tuple(padding, fc.string({ unit: "grapheme-ascii", minLength: 1, maxLength: 30 }), padding).map(([a, b, c]) => a + b + c),
  fc.tuple(padding, fc.stringMatching(/^[a-zA-Z0-9_-]{3,30}$/), padding).map(([a, b, c]) => a + b + c),
);

const claimsObject = fc
  .record(
    { given_name: claimValue, family_name: claimValue, preferred_username: claimValue },
    { requiredKeys: [] },
  )
  .map((o) => o as Record<string, unknown>);

const expectedClaim = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
};

test("Feature: registro-nombre-apellido, Property 4: Profile from claims", () => {
  fc.assert(
    fc.property(claimsObject, (raw) => {
      const result = profileFromClaims(raw);
      const first = expectedClaim(raw.given_name);
      const last = expectedClaim(raw.family_name);
      const preferred = expectedClaim(raw.preferred_username);
      assert.equal(result.firstName, first);
      assert.equal(result.lastName, last);
      assert.equal(result.displayName, first !== null && last !== null ? `${first} ${last}` : null);
      assert.equal(result.preferredUsername, preferred === null ? null : normalizeUsername(preferred));
      if (first === null && last === null && preferred === null) {
        assert.deepEqual(result, {
          firstName: null,
          lastName: null,
          displayName: null,
          preferredUsername: null,
        });
      }
    }),
    RUNS,
  );
  // Legacy account: no claims at all.
  assert.deepEqual(profileFromClaims({}), {
    firstName: null,
    lastName: null,
    displayName: null,
    preferredUsername: null,
  });
});

// ---------------------------------------------------------------------------
// Property 5: Username candidate order
// ---------------------------------------------------------------------------

const validUsername = fc.stringMatching(/^[a-z0-9_-]{3,30}$/);
// Preferred is null, a fresh valid username, or (to force dedupe) equal to base / base-suffix.
const candidateInputs = fc
  .tuple(validUsername, fc.stringMatching(/^[a-z0-9]{1,8}$/), validUsername, fc.constantFrom("fresh", "null", "base", "suffixed"))
  .map(([base, suffix, other, kind]) => {
    const preferred =
      kind === "null" ? null : kind === "base" ? base : kind === "suffixed" ? `${base}-${suffix}` : other;
    return { preferred, base, suffix };
  });

test("Feature: registro-nombre-apellido, Property 5: Username candidate order", () => {
  fc.assert(
    fc.property(candidateInputs, ({ preferred, base, suffix }) => {
      const result = usernameCandidates(preferred, base, suffix);
      // No duplicates.
      assert.equal(new Set(result).size, result.length);
      // Starts with preferred when non-null, otherwise with base.
      assert.equal(result[0], preferred ?? base);
      // Order: preferred, base, base-suffix (first occurrences only).
      const expected = [...(preferred !== null ? [preferred] : []), base, `${base}-${suffix}`].filter(
        (c, i, a) => a.indexOf(c) === i,
      );
      assert.deepEqual(result, expected);
      // base and base-suffix are always present.
      assert.ok(result.includes(base));
      assert.ok(result.includes(`${base}-${suffix}`));
    }),
    RUNS,
  );
});
