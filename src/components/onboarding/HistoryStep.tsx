"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useRouter } from "@/i18n/navigation";
import {
  playTitle,
  type PlayDetail,
  type PlaySummary,
  type PlaysPage,
  type ProductionSummary,
} from "@/lib/catalog";
import { authFetch } from "@/lib/client-auth";
import { HISTORY_MAX_ENTRIES } from "@/lib/onboarding-constants";

const SEATS = [
  { value: "Platea", key: "historySeatPlatea" },
  { value: "Anfiteatro", key: "historySeatAnfiteatro" },
  { value: "Paraíso", key: "historySeatParaiso" },
] as const;

type Draft = {
  production_id: number;
  title: string;
  place: string;
  seen_at: string;
  theater_id: number | null;
  seat_section: string | null;
};

const inputClass =
  "w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold";

function today() {
  return new Date().toISOString().slice(0, 10);
}

/** Step 3: simplified history import (theater and seating area optional). */
export function HistoryStep() {
  const t = useTranslations("onboarding");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaySummary[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [play, setPlay] = useState<PlayDetail | null>(null);
  const [productionId, setProductionId] = useState<number | "">("");
  const [seenAt, setSeenAt] = useState("");
  const [useTheater, setUseTheater] = useState(false);
  const [seat, setSeat] = useState("");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function search(e: FormEvent) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    setSearching(true);
    setError(false);
    try {
      const res = await fetch(`/api/plays?q=${encodeURIComponent(q)}&pageSize=6`);
      if (!res.ok) throw new Error(String(res.status));
      setResults(((await res.json()) as PlaysPage).data);
    } catch {
      setError(true);
    } finally {
      setSearching(false);
    }
  }

  async function choose(id: number) {
    setError(false);
    try {
      const res = await fetch(`/api/plays/${id}`);
      if (!res.ok) throw new Error(String(res.status));
      const detail = (await res.json()) as PlayDetail;
      setPlay(detail);
      setProductionId(detail.productions[0]?.id ?? "");
      setSeenAt("");
      setUseTheater(false);
      setSeat("");
    } catch {
      setError(true);
    }
  }

  const production: ProductionSummary | undefined = play?.productions.find((p) => p.id === productionId);

  function add(e: FormEvent) {
    e.preventDefault();
    if (!play || !production || !seenAt || drafts.length >= HISTORY_MAX_ENTRIES) return;
    setDrafts((cur) => [
      ...cur,
      {
        production_id: production.id,
        title: playTitle(play, locale).text ?? "",
        place: `${production.city}, ${production.country}`,
        seen_at: seenAt,
        theater_id: useTheater && production.theater ? production.theater.id : null,
        seat_section: seat || null,
      },
    ]);
    setPlay(null);
    setResults(null);
    setQuery("");
  }

  async function save() {
    setBusy(true);
    setError(false);
    try {
      const res = await authFetch("/api/onboarding/history", {
        method: "POST",
        body: JSON.stringify({
          entries: drafts.map((d) => ({
            production_id: d.production_id,
            seen_at: d.seen_at,
            ...(d.theater_id ? { theater_id: d.theater_id } : {}),
            ...(d.seat_section ? { seat_section: d.seat_section } : {}),
          })),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      router.push("/onboarding/sugerencias");
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      {!play ? (
        <section className="space-y-3">
          <form onSubmit={search} className="flex gap-2">
            <input
              aria-label={t("historySearch")}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("historySearchPlaceholder")}
              className={inputClass}
            />
            <Button type="submit" variant="secondary" loading={searching}>
              {tc("search")}
            </Button>
          </form>
          {results && results.length === 0 && (
            <p className="text-sm text-gray-400">{t("historyNoResults")}</p>
          )}
          {results && results.length > 0 && (
            <ul className="space-y-2">
              {results.map((p) => (
                <li key={p.id}>
                  <Card className="flex items-center justify-between gap-3">
                    <span className="text-white">{playTitle(p, locale).text}</span>
                    <Button size="sm" variant="secondary" onClick={() => choose(p.id)}>
                      {t("historyChoose")}
                    </Button>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <form onSubmit={add} className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <p className="font-serif text-xl text-white">{playTitle(play, locale).text}</p>
            <Button type="button" size="sm" variant="ghost" onClick={() => setPlay(null)}>
              {t("historyBack")}
            </Button>
          </div>

          {play.productions.length === 0 ? (
            <p className="text-sm text-gray-400">{t("historyNoResults")}</p>
          ) : (
            <>
              <div>
                <label htmlFor="h-production" className="mb-1 block text-sm text-gray-300">
                  {t("historyProduction")}
                </label>
                <select
                  id="h-production"
                  value={productionId}
                  onChange={(e) => setProductionId(Number(e.target.value))}
                  className={inputClass}
                >
                  {play.productions.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.city}, {p.country}
                      {p.start_date ? ` · ${p.start_date.slice(0, 4)}` : ""}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="h-date" className="mb-1 block text-sm text-gray-300">
                  {t("historyDate")}
                </label>
                <input
                  id="h-date"
                  type="date"
                  required
                  max={today()}
                  value={seenAt}
                  onChange={(e) => setSeenAt(e.target.value)}
                  className={inputClass}
                />
              </div>
              {production?.theater && (
                <label className="flex items-center gap-2 text-sm text-gray-300">
                  <input
                    type="checkbox"
                    checked={useTheater}
                    onChange={(e) => setUseTheater(e.target.checked)}
                  />
                  {t("historyTheater")}: {production.theater.name}
                </label>
              )}
              <div>
                <label htmlFor="h-seat" className="mb-1 block text-sm text-gray-300">
                  {t("historySeat")}
                </label>
                <select
                  id="h-seat"
                  value={seat}
                  onChange={(e) => setSeat(e.target.value)}
                  className={inputClass}
                >
                  <option value="">{t("historySeatNone")}</option>
                  {SEATS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {t(s.key)}
                    </option>
                  ))}
                </select>
              </div>
              <Button type="submit" variant="secondary">
                {t("historyAdd")}
              </Button>
            </>
          )}
        </form>
      )}

      <section>
        <h2 className="mb-3 font-serif text-xl font-semibold text-white">{t("historyAdded")}</h2>
        {drafts.length === 0 ? (
          <p className="text-sm text-gray-400">{t("historyEmpty")}</p>
        ) : (
          <ul className="space-y-2">
            {drafts.map((d, i) => (
              <li key={`${d.production_id}-${d.seen_at}-${i}`}>
                <Card className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-white">{d.title}</p>
                    <p className="text-xs text-gray-500">
                      {d.place} · {d.seen_at}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDrafts((cur) => cur.filter((_, j) => j !== i))}
                  >
                    {t("historyRemove")}
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {t("saveError")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={save} loading={busy} disabled={drafts.length === 0}>
          {t("historySave")}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => router.push("/onboarding/sugerencias")}>
          {t("skip")}
        </Button>
      </div>
    </div>
  );
}
