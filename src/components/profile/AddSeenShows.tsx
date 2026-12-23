"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link, useRouter } from "@/i18n/navigation";
import {
  CANONICAL_COUNTRY,
  FILTER_COUNTRY_KEYS,
  filterCountryOf,
  playTitle,
  type PlayDetail,
  type PlaySummary,
  type PlaysPage,
  type ProductionSummary,
} from "@/lib/catalog";
import { authFetch } from "@/lib/client-auth";
import { HISTORY_MAX_ENTRIES } from "@/lib/onboarding-constants";

type Tag = {
  /** Unique within the selection: `p<productionId>` or `play<playId>:<country>:<city>`. */
  key: string;
  /** Known production, or null when the play has none yet (sent as play_id). */
  production_id: number | null;
  play_id: number;
  title: string;
  place: string;
  country: string;
  city: string;
  theater_id: number | null;
};

const FIELD =
  "w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white placeholder-gray-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-palco-gold";

/** Today in the user's local time (YYYY-MM-DD). */
function today(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Own-profile control: search existing plays, pick the production seen and add
 * it as a tag. Several tags can be saved at once, all with today's date.
 * A review can be written afterwards from the production page (optional).
 */
export function AddSeenShows({ username }: { username: string }) {
  const t = useTranslations("profile");
  const locale = useLocale();
  const router = useRouter();
  const [isOwner, setIsOwner] = useState(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaySummary[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [play, setPlay] = useState<PlayDetail | null>(null);
  const [tags, setTags] = useState<Tag[]>([]);
  // Where the user saw a play that has no production in the catalog.
  const [newCountry, setNewCountry] = useState<string>(CANONICAL_COUNTRY.mx);
  const [newCity, setNewCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"search" | "save" | null>(null);
  const [summary, setSummary] = useState<{
    created: number;
    skipped: number;
    tags: (Tag & { production_id: number })[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await authFetch("/api/users/me");
        if (!res.ok) return;
        const me = (await res.json()) as { username?: string | null };
        if (!cancelled) setIsOwner(me.username === username);
      } catch {
        // No session or network error: render nothing.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!isOwner) return null;

  async function search(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setError(null);
    setPlay(null);
    try {
      const res = await fetch(`/api/plays?q=${encodeURIComponent(q)}&pageSize=8`);
      if (!res.ok) throw new Error(String(res.status));
      setResults(((await res.json()) as PlaysPage).data);
    } catch {
      setError("search");
    } finally {
      setSearching(false);
    }
  }

  function pushTag(tag: Tag) {
    setTags((cur) =>
      cur.some((x) => x.key === tag.key) || cur.length >= HISTORY_MAX_ENTRIES ? cur : [...cur, tag]
    );
  }

  function addTag(p: PlayDetail, production: ProductionSummary) {
    pushTag({
              key: `p${production.id}`,
              production_id: production.id,
              play_id: p.id,
              title: playTitle(p, locale).text ?? "",
              place: production.theater?.name
                ? `${production.theater.name}, ${production.city}`
                : `${production.city}, ${production.country}`,
              country: production.country,
              city: production.city,
              theater_id: production.theater?.id ?? null,
    });
  }

  /** Tag for a play without productions: the server finds or creates one in that city. */
  function addPlayTag(p: PlayDetail, e: FormEvent) {
    e.preventDefault();
    const city = newCity.trim();
    if (!city) return;
    pushTag({
      key: `play${p.id}:${newCountry}:${city.toLowerCase()}`,
      production_id: null,
      play_id: p.id,
      title: playTitle(p, locale).text ?? "",
      place: `${city}, ${newCountry}`,
      country: newCountry,
      city,
      theater_id: null,
    });
    setPlay(null);
    setNewCity("");
  }

  async function choose(id: number) {
    setError(null);
    try {
      const res = await fetch(`/api/plays/${id}`);
      if (!res.ok) throw new Error(String(res.status));
      const detail = (await res.json()) as PlayDetail;
      // A single production is added right away; otherwise the user picks one.
      if (detail.productions.length === 1) {
        addTag(detail, detail.productions[0]);
        setPlay(null);
      } else {
        const origin = filterCountryOf(detail.origin_country);
        setNewCountry(CANONICAL_COUNTRY[origin ?? "mx"]);
        setNewCity("");
        setPlay(detail);
      }
    } catch {
      setError("search");
    }
  }

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const seen_at = today();
      const res = await authFetch("/api/onboarding/history", {
        method: "POST",
        body: JSON.stringify({
          entries: tags.map((x) => ({
            ...(x.production_id != null
              ? { production_id: x.production_id }
              : { play_id: x.play_id }),
            seen_at,
            seen_country: x.country,
            seen_city: x.city,
            ...(x.theater_id != null ? { theater_id: x.theater_id } : {}),
          })),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as {
        created: number;
        skipped: number;
        production_ids: number[];
      };
      setSummary({
        created: body.created,
        skipped: body.skipped,
        tags: tags.map((x, i) => ({ ...x, production_id: body.production_ids[i] })),
      });
      setTags([]);
      setResults(null);
      setPlay(null);
      setQuery("");
      router.refresh();
    } catch {
      setError("save");
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    setSummary(null);
    setError(null);
  }

  if (!open) {
    return (
      <div className="mt-6">
        <Button type="button" variant="secondary" size="sm" onClick={() => setOpen(true)}>
          {t("addShows")}
        </Button>
      </div>
    );
  }

  return (
    <Card className="mt-6">
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-serif text-lg font-semibold text-white">{t("addShowsTitle")}</h2>
        <button
          type="button"
          onClick={close}
          className="text-xs text-gray-400 hover:text-white"
        >
          {t("close")}
        </button>
      </div>
      <p className="mt-1 text-xs text-gray-500">{t("addShowsHint")}</p>

      {summary ? (
        <div className="mt-4 space-y-3">
          <p role="status" className="text-sm text-palco-gold">
            {t("showsAdded", { count: summary.created })}
            {summary.skipped > 0 && ` ${t("showsSkipped", { count: summary.skipped })}`}
          </p>
          <p className="text-xs text-gray-500">{t("reviewOptional")}</p>
          <ul className="flex flex-wrap gap-2">
            {summary.tags.map((x) => (
              <li key={x.key}>
                <Link
                  href={`/producciones/${x.production_id}#reviews`}
                  className="inline-block rounded-full border border-palco-border px-3 py-1 text-xs text-gray-300 hover:border-palco-gold hover:text-white"
                >
                  {x.title} · {t("reviewNow")}
                </Link>
              </li>
            ))}
          </ul>
          <Button type="button" size="sm" variant="ghost" onClick={() => setSummary(null)}>
            {t("addMore")}
          </Button>
        </div>
      ) : (
        <>
          <form onSubmit={search} className="mt-4 flex gap-2">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className={FIELD}
            />
            <Button type="submit" size="sm" loading={searching}>
              {t("search")}
            </Button>
          </form>

          {results && results.length === 0 && (
            <p className="mt-3 text-sm text-gray-400">{t("noResults")}</p>
          )}
          {results && results.length > 0 && !play && (
            <ul className="mt-3 flex flex-wrap gap-2">
              {results.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    onClick={() => void choose(r.id)}
                    className="rounded-md border border-palco-border bg-palco-surface-2 px-3 py-1.5 text-sm text-white hover:border-palco-gold"
                  >
                    {playTitle(r, locale).text}
                  </button>
                </li>
              ))}
            </ul>
          )}

          {play && (
            <div className="mt-3 space-y-2">
              <p className="text-sm text-gray-300">
                {t("pickProduction", { title: playTitle(play, locale).text ?? "" })}
              </p>
              {play.productions.length === 0 ? (
                <form onSubmit={(e) => addPlayTag(play, e)} className="space-y-2">
                  <p className="text-xs text-gray-500">{t("noProductionsHint")}</p>
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={newCountry}
                      onChange={(e) => setNewCountry(e.target.value)}
                      aria-label={t("seenCountry")}
                      className={`${FIELD} w-auto`}
                    >
                      {FILTER_COUNTRY_KEYS.map((k) => (
                        <option key={k} value={CANONICAL_COUNTRY[k]}>
                          {t(`country_${k}`)}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      maxLength={100}
                      value={newCity}
                      onChange={(e) => setNewCity(e.target.value)}
                      placeholder={t("seenCity")}
                      aria-label={t("seenCity")}
                      className={`${FIELD} w-auto flex-1`}
                    />
                    <Button type="submit" size="sm" variant="secondary">
                      {t("addTag")}
                    </Button>
                  </div>
                </form>
              ) : (
                <ul className="flex flex-wrap gap-2">
                  {play.productions.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        onClick={() => {
                          addTag(play, p);
                          setPlay(null);
                        }}
                        className="rounded-md border border-palco-border bg-palco-surface-2 px-3 py-1.5 text-sm text-gray-200 hover:border-palco-gold"
                      >
                        {p.theater?.name ? `${p.theater.name} · ` : ""}
                        {p.city}, {p.country}
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tags.length > 0 && (
            <div className="mt-4 space-y-3">
              <ul className="flex flex-wrap gap-2" aria-label={t("selectedShows")}>
                {tags.map((x) => (
                  <li
                    key={x.key}
                    className="inline-flex items-center gap-2 rounded-full border border-palco-gold/50 bg-palco-surface-2 py-1 pl-3 pr-2 text-xs text-white"
                  >
                    <span>
                      {x.title}
                      <span className="text-gray-500"> · {x.place}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={t("removeShow", { title: x.title })}
                      onClick={() =>
                        setTags((cur) => cur.filter((c) => c.key !== x.key))
                      }
                      className="text-gray-400 hover:text-white"
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              {tags.length >= HISTORY_MAX_ENTRIES && (
                <p className="text-xs text-gray-500">{t("maxShows", { max: HISTORY_MAX_ENTRIES })}</p>
              )}
              <Button type="button" size="sm" loading={busy} onClick={() => void save()}>
                {busy ? t("savingShows") : t("saveShows", { count: tags.length })}
              </Button>
            </div>
          )}

          {error && (
            <p role="alert" className="mt-3 text-sm text-red-400">
              {error === "search" ? t("errorSearch") : t("errorSaveShows")}
            </p>
          )}
        </>
      )}
    </Card>
  );
}
