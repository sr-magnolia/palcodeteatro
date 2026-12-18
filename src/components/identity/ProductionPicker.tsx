"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { playTitle, type PlayDetail, type PlaySummary, type ProductionDetail } from "@/lib/catalog";

type Step =
  | { kind: "search" }
  | { kind: "productions"; play: PlayDetail }
  | { kind: "characters"; production: { id: number }; characters: string[] };

/**
 * Catalog search → production (→ character) selector shared by the identity
 * games. Calls `onPick` once the selection is complete.
 */
export function ProductionPicker({
  withCharacter = false,
  busy = false,
  onPick,
  onCancel,
}: {
  withCharacter?: boolean;
  busy?: boolean;
  onPick: (productionId: number, character?: string) => void;
  onCancel: () => void;
}) {
  const t = useTranslations("identity");
  const locale = useLocale();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PlaySummary[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [step, setStep] = useState<Step>({ kind: "search" });
  const [error, setError] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setResults(null);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      setError(false);
      fetch(`/api/plays?${new URLSearchParams({ q, pageSize: "8" })}`, { signal: controller.signal })
        .then(async (res) => {
          if (!res.ok) throw new Error(String(res.status));
          setResults(((await res.json()) as { data: PlaySummary[] }).data);
        })
        .catch((err) => {
          if ((err as Error).name !== "AbortError") setError(true);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  async function openPlay(id: number) {
    setError(false);
    try {
      const res = await fetch(`/api/plays/${id}`);
      if (!res.ok) throw new Error(String(res.status));
      setStep({ kind: "productions", play: (await res.json()) as PlayDetail });
    } catch {
      setError(true);
    }
  }

  async function chooseProduction(id: number) {
    if (!withCharacter) return onPick(id);
    setError(false);
    try {
      const res = await fetch(`/api/productions/${id}`);
      if (!res.ok) throw new Error(String(res.status));
      const detail = (await res.json()) as ProductionDetail;
      const characters = [
        ...new Set(detail.cast.map((c) => c.character_name).filter((c): c is string => !!c)),
      ];
      setStep({ kind: "characters", production: { id }, characters });
    } catch {
      setError(true);
    }
  }

  const itemClass =
    "w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-left text-sm text-white hover:border-palco-gold/60 disabled:opacity-60";

  return (
    <div className="mt-3 space-y-3 rounded-md border border-palco-border bg-palco-dark p-3">
      {step.kind === "search" && (
        <>
          <label className="block text-xs text-gray-400" htmlFor="identity-search">
            {t("searchLabel")}
          </label>
          <input
            id="identity-search"
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="h-9 w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 text-sm text-white placeholder-gray-500 focus:border-palco-gold/60 focus:outline-none"
          />
          {searching && <p className="text-xs text-gray-500">{t("searching")}</p>}
          {results && !searching && results.length === 0 && (
            <p className="text-xs text-gray-500">{t("noResults")}</p>
          )}
          {results && results.length > 0 && (
            <ul className="space-y-1">
              {results.map((p) => (
                <li key={p.id}>
                  <button type="button" className={itemClass} onClick={() => void openPlay(p.id)}>
                    {playTitle(p, locale).text}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {step.kind === "productions" && (
        <>
          <p className="text-sm text-gray-300">
            {t("pickProduction", { title: playTitle(step.play, locale).text ?? "" })}
          </p>
          {step.play.productions.length === 0 && (
            <p className="text-xs text-gray-500">{t("noProductions")}</p>
          )}
          <ul className="space-y-1">
            {step.play.productions.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  className={itemClass}
                  disabled={busy}
                  onClick={() => void chooseProduction(p.id)}
                >
                  {p.city}, {p.country}
                  {p.companies.length > 0 ? ` · ${p.companies.map((c) => c.name).join(", ")}` : ""}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {step.kind === "characters" && (
        <>
          <p className="text-sm text-gray-300">{t("pickCharacter")}</p>
          {step.characters.length === 0 && <p className="text-xs text-gray-500">{t("noCharacters")}</p>}
          <ul className="space-y-1">
            {step.characters.map((c) => (
              <li key={c}>
                <button
                  type="button"
                  className={itemClass}
                  disabled={busy}
                  onClick={() => onPick(step.production.id, c)}
                >
                  {c}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-400">
          {t("loadError")}
        </p>
      )}
      <div className="flex gap-2">
        {step.kind !== "search" && (
          <Button variant="ghost" size="sm" onClick={() => setStep({ kind: "search" })}>
            {t("back")}
          </Button>
        )}
        <Button variant="ghost" size="sm" onClick={onCancel}>
          {t("cancel")}
        </Button>
      </div>
    </div>
  );
}
