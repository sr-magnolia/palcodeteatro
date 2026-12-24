"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { PlayCard } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { FILTER_COUNTRY_KEYS, playTitle, regionOf, type PlaysPage } from "@/lib/catalog";

type Filters = {
  q: string;
  genre: string;
  country: string;
  city: string;
  company: string;
  language: string;
  minRating: string;
};

const EMPTY: Filters = {
  q: "",
  genre: "",
  country: "",
  city: "",
  company: "",
  language: "",
  minRating: "",
};

const PAGE_SIZE = 12;

const inputClass =
  "w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none";

export function CatalogBrowser() {
  const t = useTranslations("catalog");
  const tc = useTranslations("common");
  const locale = useLocale();

  // `draft` is what the user is typing; `applied` is what has been fetched.
  const [draft, setDraft] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<PlaysPage | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const sp = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
    for (const [key, value] of Object.entries(applied)) {
      if (value.trim()) sp.set(key, value.trim());
    }

    fetch(`/api/plays?${sp.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<PlaysPage>;
      })
      .then((json) => {
        setResult(json);
        setError(false);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setError(true);
        setLoading(false);
      });

    return () => controller.abort();
  }, [applied, page]);

  function update<K extends keyof Filters>(key: K, value: Filters[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setPage(1);
    setApplied(draft);
  }

  function clear() {
    setLoading(true);
    setPage(1);
    setDraft(EMPTY);
    setApplied(EMPTY);
  }

  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  return (
    <form onSubmit={submit} className="flex flex-col gap-6 lg:flex-row">
      {/* Sidebar filters */}
      <aside className="w-full shrink-0 lg:w-64">
        <div className="space-y-4 rounded-lg border border-palco-border bg-palco-surface p-4">
          <h2 className="font-serif text-lg font-semibold text-white">{t("filters")}</h2>

          <label className="block text-xs text-gray-400">
            {t("genre")}
            <input
              className={`${inputClass} mt-1`}
              value={draft.genre}
              onChange={(e) => update("genre", e.target.value)}
            />
          </label>
          <label className="block text-xs text-gray-400">
            {t("country")}
            <select
              className={`${inputClass} mt-1`}
              value={draft.country}
              onChange={(e) => update("country", e.target.value)}
            >
              <option value="">{t("allCountries")}</option>
              {FILTER_COUNTRY_KEYS.map((k) => (
                <option key={k} value={k}>
                  {t(`country_${k}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-gray-400">
            {t("city")}
            <input
              className={`${inputClass} mt-1`}
              value={draft.city}
              onChange={(e) => update("city", e.target.value)}
            />
          </label>
          <label className="block text-xs text-gray-400">
            {t("company")}
            <input
              className={`${inputClass} mt-1`}
              value={draft.company}
              onChange={(e) => update("company", e.target.value)}
            />
          </label>
          <label className="block text-xs text-gray-400">
            {t("language")}
            <select
              className={`${inputClass} mt-1`}
              value={draft.language}
              onChange={(e) => update("language", e.target.value)}
            >
              <option value="">{t("anyLanguage")}</option>
              <option value="es">Español</option>
              <option value="en">English</option>
            </select>
          </label>
          <label className="block text-xs text-gray-400">
            {t("minRating")}
            <select
              className={`${inputClass} mt-1`}
              value={draft.minRating}
              onChange={(e) => update("minRating", e.target.value)}
            >
              <option value="">{t("anyRating")}</option>
              {[1, 2, 3, 3.5, 4, 4.5].map((v) => (
                <option key={v} value={v}>
                  {v}+
                </option>
              ))}
            </select>
          </label>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-md bg-palco-gold px-3 py-2 text-sm font-semibold text-palco-dark hover:opacity-90"
            >
              {tc("search")}
            </button>
            <button
              type="button"
              onClick={clear}
              className="rounded-md border border-palco-border px-3 py-2 text-sm text-gray-300 hover:bg-palco-surface-2"
            >
              {t("clear")}
            </button>
          </div>
        </div>
      </aside>

      {/* Results */}
      <div className="min-w-0 flex-1">
        <div className="flex gap-2">
          <input
            type="search"
            aria-label={t("searchPlaceholder")}
            placeholder={t("searchPlaceholder")}
            className={inputClass}
            value={draft.q}
            onChange={(e) => update("q", e.target.value)}
          />
          <button
            type="submit"
            className="rounded-md bg-palco-gold px-4 py-2 text-sm font-semibold text-palco-dark hover:opacity-90"
          >
            <span aria-hidden="true">🔍</span>
            <span className="sr-only">{t("searchPlaceholder")}</span>
          </button>
        </div>

        <p className="mt-4 text-sm text-gray-400" aria-live="polite">
          {result && !error ? t("results", { count: result.total }) : "\u00A0"}
        </p>

        {error && (
          <p role="alert" className="mt-6 text-sm text-red-300">
            {t("loadError")}
          </p>
        )}

        {!error && result && result.data.length === 0 && !loading && (
          <p className="mt-6 text-sm text-gray-400">{t("noResults")}</p>
        )}

        {!error && result && (
          <div
            className={[
              "mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4",
              loading ? "opacity-60" : "",
            ].join(" ")}
          >
            {result.data.map((play) => {
              const average = play.rating.average;
              return (
                <Link key={play.id} href={`/catalogo/${play.id}`} className="block">
                  <PlayCard
                    title={playTitle(play, locale).text ?? ""}
                    imageUrl={play.photo_url ?? undefined}
                    rating={average !== null ? average.toFixed(1) : undefined}
                    regionLabel={<RegionTag region={regionOf(play.origin_country)} compact />}
                  />
                </Link>
              );
            })}
          </div>
        )}

        {result && pages > 1 && (
          <nav className="mt-8 flex items-center justify-between text-sm text-gray-300">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="rounded-md border border-palco-border px-3 py-1.5 disabled:opacity-40"
            >
              {t("previous")}
            </button>
            <span>{t("pageOf", { page, pages })}</span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-md border border-palco-border px-3 py-1.5 disabled:opacity-40"
            >
              {t("next")}
            </button>
          </nav>
        )}
      </div>
    </form>
  );
}
