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
import { isValidTimeZone } from "@/lib/schedule-logic";
import { PRODUCTION_STATUSES, oneOf } from "@/lib/schedule-validation";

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
  "tour_id",
  "tour_order",
  "status",
  "ticket_url",
  "price_min",
  "price_max",
  "currency",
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

/** Optional non-negative amount with at most two decimals. */
function money(body: Record<string, unknown>, key: string): number | null | undefined {
  const v = body[key];
  if (v === undefined || v === null) return v;
  if (
    typeof v !== "number" ||
    !Number.isFinite(v) ||
    v < 0 ||
    v > 99_999_999.99 ||
    Math.round(v * 100) / 100 !== v
  ) {
    throw new HttpError(400, `"${key}" must be a non-negative number with at most 2 decimals.`);
  }
  return v;
}

/** Optional http(s) link; rejects other schemes such as javascript:. */
function webUrl(body: Record<string, unknown>, key: string): string | null | undefined {
  const raw = str(body, key, { max: 500, nullable: true });
  if (!raw) return raw;
  let ok = false;
  try {
    const u = new URL(raw);
    ok = u.protocol === "https:" || u.protocol === "http:";
  } catch {
    ok = false;
  }
  if (!ok) throw new HttpError(400, `"${key}" must be an http(s) URL.`);
  return raw;
}

function currencyCode(body: Record<string, unknown>): string | null | undefined {
  const raw = str(body, "currency", { max: 3, nullable: true });
  if (!raw) return raw;
  if (!/^[A-Za-z]{3}$/.test(raw)) {
    throw new HttpError(400, `"currency" must be a 3-letter ISO 4217 code such as "MXN".`);
  }
  return raw.toUpperCase();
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
    tour_id: int(body, "tour_id", { min: 1, max: 2_147_483_647, nullable: true }),
    tour_order: int(body, "tour_order", { min: 1, max: 1000, nullable: true }),
    status: oneOf(body, "status", PRODUCTION_STATUSES),
    ticket_url: webUrl(body, "ticket_url"),
    price_min: money(body, "price_min"),
    price_max: money(body, "price_max"),
    currency: currencyCode(body),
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
  rejectUnknownKeys(body, ["name", "city", "country", "is_alternative_venue", "timezone"]);
  const req = !partial;
  const timezone = str(body, "timezone", { max: 64, nullable: true });
  if (timezone && !isValidTimeZone(timezone)) {
    throw new HttpError(400, `"timezone" must be an IANA time zone such as "America/Mexico_City".`);
  }
  const data = definedOnly({
    name: str(body, "name", { required: req, max: 200 }) as string | undefined,
    city: str(body, "city", { required: req, max: 120 }) as string | undefined,
    country: supportedCountry(body, req),
    is_alternative_venue: bool(body, "is_alternative_venue"),
    timezone,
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
