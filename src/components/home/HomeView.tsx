"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { Link } from "@/i18n/navigation";
import { DEFAULT_POSTER_URL, playTitle } from "@/lib/catalog";
import { authFetch } from "@/lib/client-auth";
import { formatDate } from "@/lib/format";
import type { HomeActivityItem, HomeData, HomeProduction } from "@/lib/home";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; data: HomeData };

export function HomeView() {
  const t = useTranslations("home");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    authFetch("/api/home")
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        return (await res.json()) as HomeData;
      })
      .then((data) => {
        if (!cancelled) setState({ kind: "ready", data });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === "loading") {
    return <p className="text-gray-400">{tc("loading")}</p>;
  }
  if (state.kind === "error") {
    return (
      <p role="alert" className="text-red-400">
        {t("loadError")}
      </p>
    );
  }

  const { popular, upcoming, following } = state.data;

  return (
    <div className="space-y-12">
      <Section title={t("popularTitle")} empty={t("popularEmpty")} isEmpty={popular.length === 0}>
        <ProductionGrid items={popular} locale={locale} />
      </Section>

      <Section
        title={t("upcomingTitle")}
        empty={t("upcomingEmpty")}
        isEmpty={upcoming.length === 0}
      >
        <ProductionGrid items={upcoming} locale={locale} showDate />
      </Section>

      <Section
        title={t("followingTitle")}
        empty={following === null ? undefined : t("followingEmpty")}
        isEmpty={following === null || following.length === 0}
        footer={
          following === null ? (
            <p className="text-gray-400">
              {t("followingLogin")}{" "}
              <Link href="/login" className="text-palco-gold hover:underline">
                {t("login")}
              </Link>
            </p>
          ) : (
            <Link href="/feed" className="text-sm text-palco-gold hover:underline">
              {t("seeFeed")}
            </Link>
          )
        }
      >
        <ul className="space-y-3">
          {(following ?? []).map((item) => (
            <li key={item.id}>
              <ActivityCard item={item} locale={locale} />
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

function Section({
  title,
  empty,
  isEmpty,
  footer,
  children,
}: {
  title: string;
  empty?: string;
  isEmpty: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{title}</h2>
      {isEmpty ? (
        empty && <p className="text-gray-400">{empty}</p>
      ) : (
        children
      )}
      {footer && <div className="mt-4">{footer}</div>}
    </section>
  );
}

function ProductionGrid({
  items,
  locale,
  showDate = false,
}: {
  items: HomeProduction[];
  locale: string;
  showDate?: boolean;
}) {
  const t = useTranslations("home");
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
      {items.map((p) => (
        <li key={p.id}>
          <Link href={`/producciones/${p.id}`} className="block h-full">
            <Card noPadding className="h-full overflow-hidden transition-colors hover:border-palco-gold/40">
              {/* Pre-signed, short-lived URL: plain <img> avoids optimizer caching. */}
              <img
                src={p.photo_url || DEFAULT_POSTER_URL}
                alt={playTitle(p, locale).text ?? ""}
                loading="lazy"
                className="aspect-[2/3] w-full object-cover"
              />
              <div className="p-4">
              <h3 className="font-serif text-base font-semibold text-white">
                {playTitle(p, locale).text}
              </h3>
              <p className="mt-1 text-sm text-gray-400">
                {p.city}, {p.country}
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <RegionTag region={p.region} compact />
                {showDate && p.start_date && (
                  <span className="text-xs text-palco-gold">
                    {t("opens", { date: formatDate(p.start_date, locale) })}
                  </span>
                )}
                {!showDate && p.activity !== undefined && (
                  <span className="text-xs text-gray-400">
                    {t("activityCount", { count: p.activity })}
                  </span>
                )}
              </div>
              </div>
            </Card>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function ActivityCard({ item, locale }: { item: HomeActivityItem; locale: string }) {
  const t = useTranslations("feed");
  const who = item.actor.username ? (
    <Link href={`/perfil/${item.actor.username}`} className="font-medium text-white hover:underline">
      {item.actor.display_name}
    </Link>
  ) : (
    <span className="font-medium text-white">{item.actor.display_name}</span>
  );
  const production = (
    <Link href={`/producciones/${item.production.id}`} className="text-palco-gold hover:underline">
      {playTitle(item.production, locale).text}
    </Link>
  );

  return (
    <Card>
      <p className="text-sm text-gray-400">
        {who} {item.type === "diary" ? t("sawShow", { date: formatDate(item.seen_at, locale) }) : t("reviewed")}
      </p>
      <div className="mt-1 flex flex-wrap items-center gap-2">
        {production}
        {item.type === "review" && item.overall_score !== null && (
          <span className="text-sm text-gray-300">★ {item.overall_score}</span>
        )}
      </div>
      {item.type === "review" &&
        (item.has_spoiler ? (
          <p className="mt-1 text-sm italic text-gray-500">{t("spoiler")}</p>
        ) : (
          item.excerpt && <p className="mt-1 text-sm text-gray-300">{item.excerpt}</p>
        ))}
      <p className="mt-2 text-xs text-gray-500">{formatDate(item.created_at, locale)}</p>
    </Card>
  );
}
