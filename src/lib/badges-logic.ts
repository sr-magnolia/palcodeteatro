/**
 * Pure passport/badge rules (Requirement 7.5). No database access here.
 */

export type BadgeSlug =
  | "broadway-debut"
  | "foro-alternativo"
  | "espectador-global"
  | "productor-viajero"
  | "palco-veterano";

export type PassportEntry = {
  play_id: number;
  country: string;
  city: string;
  is_alternative_venue: boolean;
};

export const GLOBAL_COUNTRIES_TARGET = 3;
export const TRAVELING_PRODUCER_COUNTRIES = 2;
export const VETERAN_TARGET = 50;

/** Groups of equivalent spellings; the first item is the canonical key. */
const COUNTRY_ALIASES: readonly (readonly string[])[] = [
  ["us", "usa", "united states", "estados unidos", "eeuu", "ee.uu."],
  ["mx", "mexico", "méxico"],
  ["gb", "uk", "united kingdom", "reino unido", "inglaterra", "england", "great britain"],
  ["fr", "france", "francia"],
  ["ie", "ireland", "irlanda"],
  ["es", "spain", "españa"],
  ["de", "germany", "alemania"],
  ["it", "italy", "italia"],
  ["ar", "argentina"],
];

const CITY_ALIASES: readonly (readonly string[])[] = [
  ["new york", "nueva york", "nyc", "new york city", "nueva york city"],
  ["london", "londres"],
  ["paris", "parís"],
  ["mexico city", "ciudad de méxico", "ciudad de mexico", "cdmx"],
  ["madrid"],
];

function canonical(value: string, groups: readonly (readonly string[])[]): string {
  const v = value.trim().toLowerCase();
  const group = groups.find((g) => g.includes(v));
  return group ? group[0] : v;
}

export const canonicalCountry = (v: string) => canonical(v, COUNTRY_ALIASES);
export const canonicalCity = (v: string) => canonical(v, CITY_ALIASES);

/** Distinct canonical countries / cities among the entries (blank ones ignored). */
export function distinctCountries(entries: readonly PassportEntry[]): string[] {
  return [...new Set(entries.map((e) => canonicalCountry(e.country)).filter(Boolean))];
}

export function distinctCities(entries: readonly PassportEntry[]): string[] {
  return [
    ...new Set(
      entries
        .filter((e) => e.city.trim())
        .map((e) => `${canonicalCity(e.city)}|${canonicalCountry(e.country)}`),
    ),
  ];
}

/** Requirement 7.5: the map needs performances in more than one country or city. */
export function isPassportMapActive(entries: readonly PassportEntry[]): boolean {
  return distinctCountries(entries).length > 1 || distinctCities(entries).length > 1;
}

/** Every badge whose condition the given diary entries satisfy. */
export function evaluateBadges(entries: readonly PassportEntry[]): BadgeSlug[] {
  const earned: BadgeSlug[] = [];

  if (entries.some((e) => canonicalCity(e.city) === "new york")) earned.push("broadway-debut");
  if (entries.some((e) => e.is_alternative_venue)) earned.push("foro-alternativo");
  if (distinctCountries(entries).length >= GLOBAL_COUNTRIES_TARGET) earned.push("espectador-global");

  const countriesByPlay = new Map<number, Set<string>>();
  for (const e of entries) {
    const set = countriesByPlay.get(e.play_id) ?? new Set<string>();
    set.add(canonicalCountry(e.country));
    countriesByPlay.set(e.play_id, set);
  }
  if ([...countriesByPlay.values()].some((s) => s.size >= TRAVELING_PRODUCER_COUNTRIES)) {
    earned.push("productor-viajero");
  }

  if (entries.length >= VETERAN_TARGET) earned.push("palco-veterano");
  return earned;
}

export type PassportStop = {
  city: string;
  country: string;
  count: number;
  /** [longitude, latitude], or null when the place is not in the built-in table. */
  coords: [number, number] | null;
};

const CITY_COORDS: Record<string, [number, number]> = {
  "new york": [-74.0, 40.71],
  london: [-0.13, 51.51],
  paris: [2.35, 48.86],
  "mexico city": [-99.13, 19.43],
  madrid: [-3.7, 40.42],
  "buenos aires": [-58.38, -34.6],
  berlin: [13.4, 52.52],
  rome: [12.5, 41.9],
  roma: [12.5, 41.9],
  dublin: [-6.26, 53.35],
  barcelona: [2.17, 41.39],
  chicago: [-87.63, 41.88],
  "los angeles": [-118.24, 34.05],
  guadalajara: [-103.35, 20.67],
  monterrey: [-100.31, 25.69],
};

const COUNTRY_COORDS: Record<string, [number, number]> = {
  us: [-98, 39],
  mx: [-102, 23],
  gb: [-2, 54],
  fr: [2, 46],
  ie: [-8, 53],
  es: [-4, 40],
  de: [10, 51],
  it: [12, 42],
  ar: [-64, -34],
};

/** Groups entries by city and attaches map coordinates when known. */
export function buildStops(entries: readonly PassportEntry[]): PassportStop[] {
  const map = new Map<string, PassportStop>();
  for (const e of entries) {
    const city = canonicalCity(e.city);
    const country = canonicalCountry(e.country);
    const key = `${city}|${country}`;
    const existing = map.get(key);
    if (existing) {
      existing.count += 1;
      continue;
    }
    map.set(key, {
      city: e.city.trim(),
      country: e.country.trim(),
      count: 1,
      coords: CITY_COORDS[city] ?? COUNTRY_COORDS[country] ?? null,
    });
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));
}
