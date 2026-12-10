import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["es", "en"],
  defaultLocale: "es",
  // 'as-needed': default locale (es) has no prefix; /en/... for English
  localePrefix: "as-needed",
  // Cookie name used to persist locale across sessions
  localeCookie: {
    name: "PALCO_LOCALE",
    maxAge: 60 * 60 * 24 * 365, // 1 year
  },
});

export type Locale = (typeof routing.locales)[number];
