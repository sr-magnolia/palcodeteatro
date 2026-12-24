"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { DEFAULT_POSTER_URL, REGIONS, playTitle, type ProductionsPage, type Region } from "@/lib/catalog";
import { formatRunDates } from "@/lib/format";

const PAGE_SIZE = 12;

const TAB_LABEL_KEY: Record<Region, "tabMx" | "tabBroadway" | "tabWorld"> = {
  mx: "tabMx",
  us: "tabBroadway",
  intl: "tabWorld",
};

export function RegionTabs() {
  const t = useTranslations("billboard");
  const tp = useTranslations("production");
  const locale = useLocale();

  const [region, setRegion] = useState<Region>("mx");
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ProductionsPage | null>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const sp = new URLSearchParams({
      region,
      status: "active",
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });

    fetch(`/api/productions?${sp.toString()}`, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<ProductionsPage>;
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
  }, [region, page]);

  function select(next: Region) {
    if (next === region) return;
    setLoading(true);
    setResult(null);
    setPage(1);
    setRegion(next);
  }

  function onKeyDown(e: React.KeyboardEvent, index: number) {
    let target = index;
    if (e.key === "ArrowRight") target = (index + 1) % REGIONS.length;
    else if (e.key === "ArrowLeft") target = (index - 1 + REGIONS.length) % REGIONS.length;
    else return;
    e.preventDefault();
    select(REGIONS[target]);
    document.getElementById(`billboard-tab-${REGIONS[target]}`)?.focus();
  }

  const pages = result ? Math.max(1, Math.ceil(result.total / result.pageSize)) : 1;

  return (
    <div>
      <div role="tablist" aria-label={t("tabsLabel")} className="flex gap-1 border-b border-palco-border">
        {REGIONS.map((r, i) => {
          const selected = r === region;
          return (
            <button
              key={r}
              id={`billboard-tab-${r}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls="billboard-panel"
              tabIndex={selected ? 0 : -1}
              onClick={() => select(r)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={[
                "-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors",
                selected
                  ? "border-palco-gold text-palco-gold"
                  : "border-transparent text-gray-400 hover:text-gray-200",
              ].join(" ")}
            >
              {t(TAB_LABEL_KEY[r])}
            </button>
          );
        })}
      </div>

      <div
        id="billboard-panel"
        role="tabpanel"
        aria-labelledby={`billboard-tab-${region}`}
        className="mt-6"
      >
        {error && (
          <p role="alert" className="text-sm text-red-300">
            {t("loadError")}
          </p>
        )}

        {loading && !error && <p className="text-sm text-gray-400">{t("loading")}</p>}

        {!error && !loading && result && result.data.length === 0 && (
          <p className="text-sm text-gray-400">{t("empty")}</p>
        )}

        {!error && result && result.data.length > 0 && (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {result.data.map((p) => (
              <li key={p.id}>
                <Link href={`/producciones/${p.id}`} className="block h-full">
                  <Card noPadding className="h-full overflow-hidden transition-colors hover:border-palco-gold/40">
                    {/* Pre-signed, short-lived URL: plain <img> avoids optimizer caching. */}
                    <img
                        src={p.play_photo_url || DEFAULT_POSTER_URL}
                        alt={playTitle(p.play, locale).text ?? ""}
                        loading="lazy"
                        className={`aspect-[16/9] w-full ${p.play_photo_url ? "object-cover" : "bg-black object-contain"}`}
                    />
                    <div className="p-4">
                    <h3 className="font-serif text-lg font-semibold text-white">
                      {playTitle(p.play, locale).text}
                    </h3>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-400">
                      <RegionTag region={region} compact />
                      {p.theater ? `${p.theater.name} · ` : ""}
                      {p.city}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-400">
                      <Badge variant="success">{tp("onStage")}</Badge>
                      <span>{formatRunDates(p.start_date, p.end_date, locale, tp)}</span>
                    </div>
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}

        {result && pages > 1 && (
          <nav className="mt-8 flex items-center justify-between text-sm text-gray-300">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setLoading(true);
                setPage((n) => n - 1);
              }}
              className="rounded-md border border-palco-border px-3 py-1.5 disabled:opacity-40"
            >
              {t("previous")}
            </button>
            <span>{t("pageOf", { page, pages })}</span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => {
                setLoading(true);
                setPage((n) => n + 1);
              }}
              className="rounded-md border border-palco-border px-3 py-1.5 disabled:opacity-40"
            >
              {t("next")}
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
