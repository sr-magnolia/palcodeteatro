"use client";

import { useLocale, useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { pickText } from "@/lib/catalog";
import { formatDate } from "@/lib/format";

export type OnThisDayEntry = {
  id: number;
  seen_at: string;
  years_ago: number;
  production: {
    id: number;
    title_es: string;
    title_en: string;
    city: string;
    country: string;
  };
};

export function OnThisDayCard({ entries }: { entries: OnThisDayEntry[] }) {
  const t = useTranslations("retention");
  const locale = useLocale();

  return (
    <Card aria-label={t("onThisDayTitle")}>
      <h3 className="text-sm font-medium uppercase tracking-wide text-gray-500">
        {t("onThisDayTitle")}
      </h3>
      {entries.length === 0 ? (
        <p className="mt-2 text-sm text-gray-400">{t("onThisDayEmpty")}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {entries.map((e) => (
            <li key={e.id} className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className="font-serif text-lg font-semibold text-palco-gold">
                {t("yearsAgo", { count: e.years_ago })}
              </span>
              <Link href={`/producciones/${e.production.id}`} className="text-white hover:text-palco-gold">
                {pickText(e.production.title_es, e.production.title_en, locale).text ?? ""}
              </Link>
              <span className="text-sm text-gray-500">
                {e.production.city}, {e.production.country}
              </span>
              <span className="ml-auto text-xs text-gray-500">{formatDate(e.seen_at, locale)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
