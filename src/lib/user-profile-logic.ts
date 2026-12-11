/**
 * Pure helpers for user profile data (names, username) used at sign-up and
 * when provisioning `users` rows from ID token claims. No prisma imports.
 */

export const NAME_MAX_LENGTH = 60;

export type NameError = "empty" | "too_long";

/** Returns the trimmed name or an error code. */
export function validateName(
  raw: string,
): { ok: true; value: string } | { ok: false; error: NameError } {
  const value = raw.trim();
  if (value.length === 0) return { ok: false, error: "empty" };
  if (value.length > NAME_MAX_LENGTH) return { ok: false, error: "too_long" };
  return { ok: true, value };
}

export const USERNAME_PATTERN = /^[a-z0-9_-]{3,30}$/;

export function normalizeUsername(raw: string): string | null {
  const u = raw.trim().toLowerCase();
  return USERNAME_PATTERN.test(u) ? u : null;
}

/** Cognito userAttributes for signUp. `preferred_username` is omitted when username is empty. */
export function buildSignUpAttributes(input: {
  email: string;
  firstName: string;
  lastName: string;
  username: string;
}): Record<string, string> {
  const attrs: Record<string, string> = {
    email: input.email.trim(),
    given_name: input.firstName.trim(),
    family_name: input.lastName.trim(),
  };
  if (input.username.trim() !== "") {
    const username = normalizeUsername(input.username);
    if (username) attrs.preferred_username = username;
  }
  return attrs;
}

export type ProfileFromClaims = {
  firstName: string | null;
  lastName: string | null;
  displayName: string | null;
  preferredUsername: string | null;
};

function claimString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const t = value.trim();
  return t === "" ? null : t;
}

/** Reads given_name, family_name, preferred_username from the raw ID token payload. */
export function profileFromClaims(raw: Record<string, unknown>): ProfileFromClaims {
  const firstName = claimString(raw.given_name);
  const lastName = claimString(raw.family_name);
  const preferred = claimString(raw.preferred_username);
  return {
    firstName,
    lastName,
    displayName: firstName && lastName ? `${firstName} ${lastName}` : null,
    preferredUsername: preferred ? normalizeUsername(preferred) : null,
  };
}

/** Ordered username candidates: preferred (if any), base, base-suffix; no duplicates. */
export function usernameCandidates(
  preferred: string | null,
  base: string,
  suffix: string,
): string[] {
  const list = [...(preferred ? [preferred] : []), base, `${base}-${suffix}`];
  return list.filter((c, i) => list.indexOf(c) === i);
}

export const PROFILE_UPDATE_FIELDS = ["first_name", "last_name", "username"] as const;
export type ProfileField = (typeof PROFILE_UPDATE_FIELDS)[number];

export type ProfileFieldError = "empty" | "too_long" | "invalid_username" | "not_a_string";

export type ProfileBodyError = "not_an_object" | "no_fields" | "unknown_fields";

export type ProfileUpdate = { first_name?: string; last_name?: string; username?: string };

export type ProfileUpdateResult =
  | { ok: true; data: ProfileUpdate }
  | {
      ok: false;
      bodyError?: ProfileBodyError;
      fieldErrors: Partial<Record<ProfileField, ProfileFieldError>>;
    };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

/** Validates a PATCH body. Returns only the keys present, trimmed/normalized. */
export function validateProfileUpdate(body: unknown): ProfileUpdateResult {
  if (!isPlainObject(body)) {
    return { ok: false, bodyError: "not_an_object", fieldErrors: {} };
  }
  const keys = Object.keys(body);
  const allowed: readonly string[] = PROFILE_UPDATE_FIELDS;
  if (keys.some((k) => !allowed.includes(k))) {
    return { ok: false, bodyError: "unknown_fields", fieldErrors: {} };
  }
  if (keys.length === 0) {
    return { ok: false, bodyError: "no_fields", fieldErrors: {} };
  }

  const data: ProfileUpdate = {};
  const fieldErrors: Partial<Record<ProfileField, ProfileFieldError>> = {};

  for (const field of PROFILE_UPDATE_FIELDS) {
    if (!Object.hasOwn(body, field)) continue;
    const raw = body[field];
    if (typeof raw !== "string") {
      fieldErrors[field] = "not_a_string";
      continue;
    }
    if (field === "username") {
      const username = normalizeUsername(raw);
      if (username === null) fieldErrors.username = "invalid_username";
      else data.username = username;
    } else {
      const result = validateName(raw);
      if (result.ok) data[field] = result.value;
      else fieldErrors[field] = result.error;
    }
  }

  if (Object.keys(fieldErrors).length > 0) return { ok: false, fieldErrors };
  return { ok: true, data };
}

export function computeDisplayName(first: string, last: string): string {
  return `${first.trim()} ${last.trim()}`;
}

export type ProfileRow = {
  first_name: string | null;
  last_name: string | null;
  username: string | null;
  display_name: string;
};

/** Applies a validated update to a row. Recomputes display_name only when both names are set. */
export function applyProfileUpdate(row: ProfileRow, data: ProfileUpdate): ProfileRow {
  const next: ProfileRow = { ...row };
  if (data.first_name !== undefined) next.first_name = data.first_name;
  if (data.last_name !== undefined) next.last_name = data.last_name;
  if (data.username !== undefined) next.username = data.username;

  const touchedName = data.first_name !== undefined || data.last_name !== undefined;
  if (touchedName && next.first_name !== null && next.last_name !== null) {
    next.display_name = computeDisplayName(next.first_name, next.last_name);
  }
  return next;
}

export type ProfileFormValues = { firstName: string; lastName: string; username: string };

type ServerProfile = {
  first_name: string | null;
  last_name: string | null;
  username: string;
};

/** Maps a GET /api/users/me payload to form values (null names become ""). */
export function profileToFormValues(p: ServerProfile): ProfileFormValues {
  return {
    firstName: p.first_name ?? "",
    lastName: p.last_name ?? "",
    username: p.username,
  };
}

function comparableUsername(raw: string): string {
  return normalizeUsername(raw) ?? raw.trim().toLowerCase();
}

/** True if any field differs after trimming names and normalizing the username. */
export function hasProfileChanges(
  initial: ProfileFormValues,
  current: ProfileFormValues,
): boolean {
  return (
    initial.firstName.trim() !== current.firstName.trim() ||
    initial.lastName.trim() !== current.lastName.trim() ||
    comparableUsername(initial.username) !== comparableUsername(current.username)
  );
}

/** False when the normalized input is invalid or equals the current username. */
export function shouldCheckAvailability(currentUsername: string, input: string): boolean {
  const next = normalizeUsername(input);
  if (next === null) return false;
  return next !== normalizeUsername(currentUsername);
}

/** Cognito attributes to write after a save; null names are omitted. */
export function buildCognitoProfileAttributes(p: ServerProfile): Record<string, string> {
  const attrs: Record<string, string> = {};
  if (p.first_name !== null) attrs.given_name = p.first_name;
  if (p.last_name !== null) attrs.family_name = p.last_name;
  attrs.preferred_username = p.username;
  return attrs;
}
