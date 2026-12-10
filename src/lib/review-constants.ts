/**
 * Review enums shared by the API validation (server) and ReviewForm (client).
 * Kept free of server-only imports so it is safe in Client Components.
 */

export const REVIEW_LANGUAGES = ["es", "en"] as const;
export const TEMPLATE_ROLES = ["spectator", "artist", "producer"] as const;
export const REVIEW_CATEGORIES = [
  "text",
  "performance",
  "direction",
  "scenography",
  "costume",
  "lighting",
  "sound",
] as const;

export type ReviewLanguageValue = (typeof REVIEW_LANGUAGES)[number];
export type ReviewCategoryValue = (typeof REVIEW_CATEGORIES)[number];
