"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { Link } from "@/i18n/navigation";
import { playTitle } from "@/lib/catalog";
import { authFetch } from "@/lib/client-auth";
import { formatDate } from "@/lib/format";
import type { TravelData } from "@/lib/travel";

type State = { kind: "loading" } | { kind: "error" } | { kind: "ready"; data: TravelData };

const inputClass =
  "w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none";

export function TravelView() {
  const t = useTranslations("travel");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [draft, setDraft] = useState("");
  const [destination, setDestination] = useState("");
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    const qs = destination ? `?destination=${encodeURIComponent(destination)}` : "";
    authFetch(`/api/travel${qs}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(String(res.status));
        return (await res.json()) as TravelData;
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
  }, [destination]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setState({ kind: "loading" });
    setDestination(draft.trim());
  }

  function clear() {
    setDraft("");
    setState({ kind: "loading" });
    setDestination("");
  }

  return (
    <div className="space-y-8">
      <form onSubmit={submit} role="search" className="flex flex-col gap-2 sm:flex-row">
        <input
          type="search"
          maxLength={80}
          aria-label={t("destinationLabel")}
          placeholder={t("destinationPlaceholder")}
          className={inputClass}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button
          type="submit"
          className="rounded-md bg-palco-gold px-4 py-2 text-sm font-semibold text-palco-dark hover:opacity-90"
        >
          {t("search")}
        </button>
        {destination && (
          <button
            type="button"
            onClick={clear}
            className="rounded-md border border-palco-border px-4 py-2 text-sm text-gray-300 hover:bg-palco-surface-2"
          >
            {t("clear")}
          </button>
        )}
      </form>

      {state.kind === "loading" && <p className="text-gray-400">{tc("loading")}</p>}
      {state.kind === "error" && (
        <p role="alert" className="text-red-400">
          {t("loadError")}
        </p>
      )}
      {state.kind === "ready" && (
        <Results data={state.data} locale={locale} />
      )}
    </div>
  );
}

function Results({ data, locale }: { data: TravelData; locale: string }) {
  const t = useTranslations("travel");

  let heading: string;
  if (data.destination) heading = t("resultsFor", { destination: data.destination });
  else if (data.origin_country) heading = t("outsideOrigin", { country: data.origin_country });
  else heading = t("allDestinations");

  return (
    <section aria-live="polite">
      <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{heading}</h2>
      {data.data.length === 0 ? (
        <p className="text-gray-400">
          {data.destination ? t("emptyDestination") : t("empty")}
        </p>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {data.data.map((p) => (
              <li key={p.id}>
                <Link href={`/producciones/${p.id}`} className="block h-full">
                  <Card noPadding className="h-full overflow-hidden transition-colors hover:border-palco-gold/40">
                    {p.photo_url && (
                      // Pre-signed, short-lived URL: plain <img> avoids optimizer caching.
                      <img
                        src={p.photo_url}
                        alt={playTitle(p, locale).text ?? ""}
                        loading="lazy"
                        className="aspect-[16/9] w-full object-cover"
                      />
                    )}
                    <div className="p-4">
                    <h3 className="font-serif text-base font-semibold text-white">
                      {playTitle(p, locale).text}
                    </h3>
                    <p className="mt-1 text-sm text-gray-400">
                      {p.city}, {p.country}
                    </p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <RegionTag region={p.region} compact />
                      {p.end_date && (
                        <span className="text-xs text-palco-gold">
                          {t("until", { date: formatDate(p.end_date, locale) })}
                        </span>
                      )}
                    </div>
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
          {data.total > data.data.length && (
            <p className="mt-4 text-sm text-gray-400">
              {t("showing", { shown: data.data.length, total: data.total })}
            </p>
          )}
        </>
      )}
      {!data.destination && !data.origin_country && (
        <p className="mt-4 text-sm text-gray-400">{t("noOriginHint")}</p>
      )}
    </section>
  );
}
