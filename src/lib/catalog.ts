/**
 * Shared types and helpers for the catalog pages (plays and productions).
 * Types mirror the JSON returned by /api/plays and /api/productions.
 */

export type Lang = "es" | "en";

export type RatingSummary = { average: number | null; count: number };

export type PlaySummary = {
  id: number;
  title_es: string;
  title_en: string;
  synopsis_es: string | null;
  synopsis_en: string | null;
  genre: string;
  origin_country: string;
  premiere_year: number | null;
  /** Short-lived pre-signed URL of the poster, if any. */
  photo_url?: string | null;
  production_count: number;
  rating: RatingSummary;
};

export type PlaysPage = {
  data: PlaySummary[];
  page: number;
  pageSize: number;
  total: number;
};

export type Theater = {
  id: number;
  name: string;
  city: string;
  country: string;
  /** IANA time zone ("America/Mexico_City"); performance times are shown in it. */
  timezone?: string | null;
};
export type Company = { id: number; name: string; country: string; verified: boolean };

export type ProductionSummary = {
  id: number;
  play_id: number;
  country: string;
  city: string;
  start_date: string | null;
  end_date: string | null;
  language: string;
  companies: Company[];
  theater: Theater | null;
  rating: RatingSummary;
  status?: "scheduled" | "cancelled";
  tour_id?: number | null;
  tour_order?: number | null;
  ticket_url?: string | null;
  /** Decimal amounts arrive as strings ("150" / "450.50"). */
  price_min?: string | null;
  price_max?: string | null;
  /** ISO 4217 code of the prices. */
  currency?: string | null;
};

export type PerformanceStatus = "available" | "sold_out" | "cancelled";
export type PerformanceItem = {
  id: number;
  /** Absolute UTC instant. */
  starts_at: string;
  hall: string | null;
  status: PerformanceStatus;
};
export type TourStop = {
  id: number;
  city: string;
  country: string;
  start_date: string | null;
  end_date: string | null;
  status: "scheduled" | "cancelled";
  tour_order: number | null;
  theater: { id: number; name: string } | null;
};
export type TourInfo = {
  id: number;
  name: string;
  start_date: string | null;
  end_date: string | null;
  status: "scheduled" | "cancelled";
  stops: TourStop[];
};

export type PlayDetail = Omit<PlaySummary, "production_count"> & {
  productions: ProductionSummary[];
};

export type CastMember = {
  person_id: number;
  name: string;
  role: "actor" | "director" | "playwright" | "designer";
  character_name: string | null;
  role_in_production: string | null;
};

export type Review = {
  id: number;
  overall_score: number | null;
  review_text: string | null;
  review_language: Lang;
  region_tag: Region;
  has_spoiler: boolean;
  created_at: string;
  /** Set when the author edited the review after publishing. */
  edited_at?: string | null;
  like_count?: number;
  dislike_count?: number;
  my_vote?: "like" | "dislike" | null;
  is_mine?: boolean;
  author?: { username: string | null; display_name: string } | null;
};

export type ProductionDetail = Omit<ProductionSummary, "rating"> & {
  play: Omit<PlaySummary, "production_count" | "rating">;
  cast: CastMember[];
  /** Short-lived pre-signed URL of the production photo, if any. */
  photo_url?: string | null;
  rating: RatingSummary;
  reviews: Review[];
  performances: PerformanceItem[];
  tour: TourInfo | null;
};

export type LocalizedText = {
  text: string | null;
  /** Language the text is actually written in. */
  lang: Lang;
  /** True when the preferred language was empty and the other one was used. */
  isFallback: boolean;
};

/**
 * Picks the text for the active locale, falling back to the other language
 * when the preferred one is empty.
 */
export function pickText(
  es: string | null | undefined,
  en: string | null | undefined,
  locale: string
): LocalizedText {
  const preferred: Lang = locale === "en" ? "en" : "es";
  const other: Lang = preferred === "en" ? "es" : "en";
  const values = { es: es?.trim() || null, en: en?.trim() || null };
  if (values[preferred]) return { text: values[preferred], lang: preferred, isFallback: false };
  if (values[other]) return { text: values[other], lang: other, isFallback: true };
  return { text: null, lang: preferred, isFallback: false };
}

export function playTitle(play: { title_es: string; title_en: string }, locale: string) {
  return pickText(play.title_es, play.title_en, locale);
}

export type Region = "mx" | "us" | "intl";

/** Poster shown when a play has no uploaded image. */
export const DEFAULT_POSTER_URL = "/playbill-not-found.jpg";

export const REGIONS: readonly Region[] = ["mx", "us", "intl"];

/** Lowercase country spellings that belong to the "mx" and "us" regions. */
export const REGION_COUNTRIES: Record<Exclude<Region, "intl">, readonly string[]> = {
  mx: ["mx", "mex", "méxico", "mexico"],
  us: ["us", "usa", "united states", "estados unidos", "ee. uu.", "ee.uu."],
};

/** Countries offered by the admin country filter; `aliases` are all known spellings (lowercase). */
export const FILTER_COUNTRIES = {
  mx: REGION_COUNTRIES.mx,
  us: REGION_COUNTRIES.us,
  uk: ["gb", "uk", "united kingdom", "reino unido", "inglaterra", "england", "great britain"],
} as const;
export type FilterCountry = keyof typeof FILTER_COUNTRIES;
/** Name stored for each country when it is picked from a list (matches the theaters seed). */
export const CANONICAL_COUNTRY: Record<FilterCountry, string> = {
  mx: "México",
  us: "USA",
  uk: "United Kingdom",
};
/** The listed country that a stored spelling ("MX", "mexico", "Reino Unido"...) refers to, if any. */
export function filterCountryOf(value: string): FilterCountry | null {
  const v = value.trim().toLowerCase();
  return FILTER_COUNTRY_KEYS.find((k) => (FILTER_COUNTRIES[k] as readonly string[]).includes(v)) ?? null;
}
export const FILTER_COUNTRY_KEYS = Object.keys(FILTER_COUNTRIES) as FilterCountry[];

/** Maps a production/play country to the region tag used by RegionTag. */
export function regionOf(country: string): Region {
  const c = country.trim().toLowerCase();
  if (REGION_COUNTRIES.mx.includes(c)) return "mx";
  if (REGION_COUNTRIES.us.includes(c)) return "us";
  return "intl";
}

/** A production returned by GET /api/productions (list view). */
export type ProductionListItem = Omit<ProductionSummary, "rating"> & {
  /** Short-lived pre-signed URL of the play poster, if any. */
  play_photo_url?: string | null;
  play: Omit<PlaySummary, "production_count" | "rating">;
  rating: RatingSummary;
};

export type ProductionsPage = {
  data: ProductionListItem[];
  page: number;
  pageSize: number;
  total: number;
};

export type RunStatus = "upcoming" | "active" | "ended" | "unknown";

/** Whether a production run is in the future, ongoing, finished or undated. */
export function runStatus(
  start: string | null,
  end: string | null,
  now: Date = new Date()
): RunStatus {
  if (!start && !end) return "unknown";
  const s = start ? new Date(start) : null;
  const e = end ? new Date(end) : null;
  if (e && e < now) return "ended";
  if (s && s > now) return "upcoming";
  return "active";
}
