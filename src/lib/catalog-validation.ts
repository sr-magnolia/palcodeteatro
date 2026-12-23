/**
 * Input validation for Play and Production write endpoints.
 * `partial = true` is used for PUT (every field optional, at least one required).
 */

import {
  HttpError,
  date,
  definedOnly,
  int,
  rejectUnknownKeys,
  str,
} from "@/lib/api";
import { CANONICAL_COUNTRY, FILTER_COUNTRY_KEYS, filterCountryOf } from "@/lib/catalog";

const PLAY_FIELDS = [
  "title_es",
  "title_en",
  "synopsis_es",
  "synopsis_en",
  "genre",
  "origin_country",
  "premiere_year",
] as const;

export function validatePlay(body: Record<string, unknown>, partial: boolean) {
  rejectUnknownKeys(body, PLAY_FIELDS);
  const req = !partial;
  const data = definedOnly({
    title_es: str(body, "title_es", { required: req, max: 200 }) as string | undefined,
    title_en: str(body, "title_en", { required: req, max: 200 }) as string | undefined,
    synopsis_es: str(body, "synopsis_es", { max: 10000, nullable: true }),
    synopsis_en: str(body, "synopsis_en", { max: 10000, nullable: true }),
    genre: str(body, "genre", { required: req, max: 80 }) as string | undefined,
    origin_country: str(body, "origin_country", { required: req, max: 80 }) as string | undefined,
    premiere_year: int(body, "premiere_year", {
      min: 1000,
      max: new Date().getFullYear() + 10,
      nullable: true,
    }),
  });
  if (partial && Object.keys(data).length === 0) {
    throw new HttpError(400, "No updatable fields provided.");
  }
  return data;
}

const PRODUCTION_FIELDS = [
  "play_id",
  "company_ids",
  "country",
  "city",
  "theater_id",
  "start_date",
  "end_date",
  "language",
  "approval_status",
] as const;

export const APPROVAL_STATUSES = ["pending", "approved", "rejected"] as const;
export type ApprovalStatusValue = (typeof APPROVAL_STATUSES)[number];

const MAX_COMPANIES_PER_PRODUCTION = 10;

/** Optional array of distinct positive integer ids. */
function idList(body: Record<string, unknown>, key: string): number[] | undefined {
  const v = body[key];
  if (v === undefined) return undefined;
  if (
    !Array.isArray(v) ||
    v.length > MAX_COMPANIES_PER_PRODUCTION ||
    !v.every((n) => Number.isInteger(n) && n >= 1 && n <= 2_147_483_647)
  ) {
    throw new HttpError(
      400,
      `"${key}" must be an array of up to ${MAX_COMPANIES_PER_PRODUCTION} positive integer ids.`,
    );
  }
  return [...new Set(v as number[])];
}

export function validateProduction(body: Record<string, unknown>, partial: boolean) {
  rejectUnknownKeys(body, PRODUCTION_FIELDS);
  const req = !partial;

  const language = str(body, "language", { required: req, max: 10 }) as string | undefined;
  if (language !== undefined && !/^[a-z]{2}(-[A-Za-z]{2})?$/.test(language)) {
    throw new HttpError(400, `"language" must be a language code such as "es" or "en".`);
  }

  let approval_status: ApprovalStatusValue | undefined;
  if (body.approval_status !== undefined) {
    if (!APPROVAL_STATUSES.includes(body.approval_status as ApprovalStatusValue)) {
      throw new HttpError(400, `"approval_status" must be one of: ${APPROVAL_STATUSES.join(", ")}.`);
    }
    approval_status = body.approval_status as ApprovalStatusValue;
  }

  const start_date = date(body, "start_date");
  const end_date = date(body, "end_date");
  if (start_date && end_date && end_date < start_date) {
    throw new HttpError(400, `"end_date" cannot be before "start_date".`);
  }

  const data = definedOnly({
    play_id: int(body, "play_id", { required: req, min: 1, max: 2_147_483_647 }) as number | undefined,
    company_ids: idList(body, "company_ids"),
    theater_id: int(body, "theater_id", { min: 1, max: 2_147_483_647, nullable: true }),
    country: str(body, "country", { required: req, max: 80 }) as string | undefined,
    city: str(body, "city", { required: req, max: 120 }) as string | undefined,
    start_date,
    end_date,
    language,
  });

  if (partial && Object.keys(data).length === 0 && approval_status === undefined) {
    throw new HttpError(400, "No updatable fields provided.");
  }
  return { data, approval_status };
}

// ---------------------------------------------------------------------------
// Theater / Company / Person (admin catalog)
// ---------------------------------------------------------------------------

function bool(body: Record<string, unknown>, key: string): boolean | undefined {
  const v = body[key];
  if (v === undefined) return undefined;
  if (typeof v !== "boolean") throw new HttpError(400, `"${key}" must be a boolean.`);
  return v;
}

function requireSomething(data: Record<string, unknown>, partial: boolean) {
  if (partial && Object.keys(data).length === 0) {
    throw new HttpError(400, "No updatable fields provided.");
  }
}

/** Theaters only exist in the supported countries; stores the canonical name (e.g. "mexico" -> "México"). */
function supportedCountry(body: Record<string, unknown>, required: boolean): string | undefined {
  const raw = str(body, "country", { required, max: 80 }) as string | undefined;
  if (raw === undefined) return undefined;
  const key = filterCountryOf(raw);
  if (!key) {
    throw new HttpError(400, `"country" must be one of: ${FILTER_COUNTRY_KEYS.join(", ")}.`);
  }
  return CANONICAL_COUNTRY[key];
}
export function validateTheater(body: Record<string, unknown>, partial: boolean) {
  rejectUnknownKeys(body, ["name", "city", "country", "is_alternative_venue"]);
  const req = !partial;
  const data = definedOnly({
    name: str(body, "name", { required: req, max: 200 }) as string | undefined,
    city: str(body, "city", { required: req, max: 120 }) as string | undefined,
    country: supportedCountry(body, req),
    is_alternative_venue: bool(body, "is_alternative_venue"),
  });
  requireSomething(data, partial);
  return data;
}

export function validateCompany(body: Record<string, unknown>, partial: boolean) {
  rejectUnknownKeys(body, ["name", "country", "verified", "focus", "base_city"]);
  const req = !partial;
  const data = definedOnly({
    name: str(body, "name", { required: req, max: 200 }) as string | undefined,
    country: str(body, "country", { required: req, max: 80 }) as string | undefined,
    verified: bool(body, "verified"),
    focus: str(body, "focus", { max: 200, nullable: true }) as string | null | undefined,
    base_city: str(body, "base_city", { max: 120, nullable: true }) as string | null | undefined,
  });
  requireSomething(data, partial);
  return data;
}

export const PERSON_ROLES = ["actor", "director", "playwright", "designer"] as const;
export type PersonRoleValue = (typeof PERSON_ROLES)[number];

export function validatePerson(body: Record<string, unknown>, partial: boolean) {
  rejectUnknownKeys(body, ["name", "role"]);
  const req = !partial;
  const role = body.role;
  if (role === undefined ? req : !PERSON_ROLES.includes(role as PersonRoleValue)) {
    throw new HttpError(400, `"role" must be one of: ${PERSON_ROLES.join(", ")}.`);
  }
  const data = definedOnly({
    name: str(body, "name", { required: req, max: 200 }) as string | undefined,
    role: role as PersonRoleValue | undefined,
  });
  requireSomething(data, partial);
  return data;
}
