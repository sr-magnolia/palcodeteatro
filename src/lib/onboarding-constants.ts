/**
 * Onboarding constants that are safe to import from client components
 * (no server-only dependencies).
 */

export const ONBOARDING_STEPS = ["idioma", "gustos", "historial", "sugerencias"] as const;

/** Value stored in `users.favorite_genres` -> i18n key under `onboarding.genres`. */
export const GENRES = [
  { value: "Drama", key: "drama" },
  { value: "Comedia", key: "comedy" },
  { value: "Musical", key: "musical" },
  { value: "Tragedia", key: "tragedy" },
  { value: "Drama Absurdo", key: "absurd" },
  { value: "Thriller", key: "thriller" },
  { value: "Infantil", key: "children" },
  { value: "Clásico", key: "classic" },
] as const;

export const MAX_FAVORITE_GENRES = 8;
export const SUGGESTION_COUNT = 3;
export const HISTORY_MAX_ENTRIES = 50;
