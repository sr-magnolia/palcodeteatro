"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { authFetch } from "@/lib/client-auth";

export type CompanyTag = { id: number; name: string };

type Found = CompanyTag & { country: string; base_city: string | null };

const COUNTRY_SUGGESTIONS = ["México", "USA", "United Kingdom"];

const inputClass =
  "h-10 w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 text-sm text-white";

/**
 * Multi-select of production companies shown as removable tags. Typing searches
 * the companies; if the typed name does not exist, an admin or verified producer
 * can create it on the spot (the API rejects anyone else with 403).
 */
export function CompanyTagInput({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: CompanyTag[];
  onChange: (next: CompanyTag[]) => void;
}) {
  const t = useTranslations("companyPicker");
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Found[]>([]);
  const [searched, setSearched] = useState(false);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [country, setCountry] = useState("");
  const [baseCity, setBaseCity] = useState("");
  const [focus, setFocus] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const trimmed = query.trim();

  // Debounced search; a newer keystroke cancels the previous request.
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ pageSize: "8" });
        if (trimmed) params.set("q", trimmed);
        const res = await authFetch(`/api/companies?${params}`, { signal: controller.signal });
        if (!res.ok) throw new Error(String(res.status));
        setResults(((await res.json()) as { data: Found[] }).data);
        setSearched(true);
        setError(null);
      } catch (err) {
        if ((err as Error).name !== "AbortError") setError(t("searchError"));
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, open, t]);

  // Close the dropdown when clicking outside.
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setCreating(false);
      }
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const selectedIds = new Set(value.map((v) => v.id));
  const options = results.filter((r) => !selectedIds.has(r.id));
  const exactMatch = results.some((r) => r.name.toLowerCase() === trimmed.toLowerCase());
  const canCreate = searched && trimmed.length > 0 && !exactMatch;

  function add(tag: CompanyTag) {
    if (!selectedIds.has(tag.id)) onChange([...value, { id: tag.id, name: tag.name }]);
    setQuery("");
    setCreating(false);
    setError(null);
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter") {
      e.preventDefault(); // never submit the surrounding form from here
      if (options[0]) add(options[0]);
    } else if (e.key === "Backspace" && query === "" && value.length > 0) {
      onChange(value.slice(0, -1));
    } else if (e.key === "Escape") {
      setOpen(false);
      setCreating(false);
    }
  }

  async function create() {
    setBusy(true);
    setError(null);
    try {
      const body: Record<string, string> = { name: trimmed, country: country.trim() };
      if (baseCity.trim()) body.base_city = baseCity.trim();
      if (focus.trim()) body.focus = focus.trim();
      const res = await authFetch("/api/companies", { method: "POST", body: JSON.stringify(body) });
      if (res.status === 403) throw new Error(t("forbidden"));
      if (res.status === 409) throw new Error(t("duplicate"));
      if (!res.ok) throw new Error(t("createError"));
      add((await res.json()) as CompanyTag);
      setCountry("");
      setBaseCity("");
      setFocus("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div ref={rootRef} className="relative">
      <div className="flex min-h-10 flex-wrap items-center gap-2 rounded-md border border-palco-border bg-palco-surface-2 px-2 py-1.5">
        {value.map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 rounded-full bg-palco-border px-2.5 py-0.5 text-xs text-white"
          >
            {tag.name}
            <button
              type="button"
              aria-label={t("remove", { name: tag.name })}
              onClick={() => onChange(value.filter((v) => v.id !== tag.id))}
              className="text-gray-400 hover:text-white"
            >
              ×
            </button>
          </span>
        ))}
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={open}
          aria-autocomplete="list"
          autoComplete="off"
          value={query}
          placeholder={value.length === 0 ? t("placeholder") : ""}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setSearched(false);
            setOpen(true);
            setCreating(false);
          }}
          onKeyDown={onKeyDown}
          className="min-w-[10rem] flex-1 bg-transparent text-sm text-white outline-none"
        />
      </div>

      {open && (
        <div className="absolute z-20 mt-1 w-full rounded-md border border-palco-border bg-palco-surface p-1 shadow-lg">
          {options.length > 0 && (
            <ul role="listbox">
              {options.map((o) => (
                <li key={o.id} role="option" aria-selected={false}>
                  <button
                    type="button"
                    onClick={() => add(o)}
                    className="flex w-full flex-col rounded px-3 py-1.5 text-left text-sm text-white hover:bg-palco-surface-2"
                  >
                    {o.name}
                    <span className="text-xs text-gray-400">
                      {[o.base_city, o.country].filter(Boolean).join(" · ")}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {searched && options.length === 0 && !canCreate && (
            <p className="px-3 py-2 text-sm text-gray-400">{t("noResults")}</p>
          )}
          {canCreate && !creating && (
            <button
              type="button"
              onClick={() => setCreating(true)}
              className="w-full rounded px-3 py-1.5 text-left text-sm text-palco-gold hover:bg-palco-surface-2"
            >
              {t("create", { name: trimmed })}
            </button>
          )}
          {canCreate && creating && (
            <div className="space-y-2 p-2">
              <p className="text-xs text-gray-400">{t("createTitle", { name: trimmed })}</p>
              <input
                type="text"
                list="company-country-suggestions"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                placeholder={`${t("country")} *`}
                aria-label={t("country")}
                className={inputClass}
              />
              <datalist id="company-country-suggestions">
                {COUNTRY_SUGGESTIONS.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <input
                type="text"
                value={baseCity}
                onChange={(e) => setBaseCity(e.target.value)}
                placeholder={t("baseCity")}
                aria-label={t("baseCity")}
                className={inputClass}
              />
              <input
                type="text"
                value={focus}
                onChange={(e) => setFocus(e.target.value)}
                placeholder={t("focus")}
                aria-label={t("focus")}
                className={inputClass}
              />
              <div className="flex gap-2">
                <Button type="button" size="sm" loading={busy} disabled={!country.trim()} onClick={() => void create()}>
                  {t("save")}
                </Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => setCreating(false)}>
                  {t("cancel")}
                </Button>
              </div>
            </div>
          )}
          {error && (
            <p role="alert" className="px-3 py-2 text-xs text-red-400">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}