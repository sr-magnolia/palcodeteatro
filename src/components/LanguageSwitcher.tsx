"use client";

/**
 * LanguageSwitcher — toggles between Spanish and English.
 *
 * Uses next-intl's locale-aware router so the switch:
 *   • stays on the current path (no full page reload)
 *   • writes the new locale to the PALCO_LOCALE cookie via the proxy middleware
 *   • does NOT require the user to log out or reload their session
 */

import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import { useTransition } from "react";
import type { Locale } from "@/i18n/routing";

const LOCALES: { code: Locale; flag: string; label: string }[] = [
  { code: "es", flag: "🇲🇽", label: "ES" },
  { code: "en", flag: "🇺🇸", label: "EN" },
];

export function LanguageSwitcher() {
  const t = useTranslations("common");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();

  function switchLocale(next: Locale) {
    if (next === locale) return;
    startTransition(() => {
      router.replace(pathname, { locale: next });
    });
  }

  return (
    <div
      className="flex items-center gap-1 rounded-full border border-gray-700 bg-gray-900 px-1 py-0.5"
      role="group"
      aria-label={t("switchLanguage")}
    >
      {LOCALES.map(({ code, flag, label }) => {
        const isActive = code === locale;
        return (
          <button
            key={code}
            onClick={() => switchLocale(code)}
            disabled={isPending}
            aria-pressed={isActive}
            aria-label={code === "es" ? t("spanish") : t("english")}
            className={[
              "rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
              isActive
                ? "bg-palco-gold text-palco-dark"
                : "text-gray-400 hover:text-white",
              isPending ? "cursor-wait opacity-60" : "",
            ].join(" ")}
          >
            <span aria-hidden="true">{flag}</span> {label}
          </button>
        );
      })}
    </div>
  );
}
