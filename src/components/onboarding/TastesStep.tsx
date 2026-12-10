"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useRouter } from "@/i18n/navigation";
import { REGIONS, type Region } from "@/lib/catalog";
import { authFetch } from "@/lib/client-auth";
import { GENRES, MAX_FAVORITE_GENRES } from "@/lib/onboarding-constants";
import type { Preferences } from "@/lib/onboarding";

/** Step 2: favourite genres, main region and (optional) home city. */
export function TastesStep() {
  const t = useTranslations("onboarding");
  const tr = useTranslations("regions");
  const router = useRouter();
  const [genres, setGenres] = useState<string[]>([]);
  const [region, setRegion] = useState<Region | null>(null);
  const [city, setCity] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  // Prefill when the user comes back to this step.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await authFetch("/api/users/me/preferences");
        if (!res.ok || cancelled) return;
        const p = (await res.json()) as Preferences;
        setGenres(p.favorite_genres);
        setRegion(p.main_region);
        setCity(p.home_city ?? "");
      } catch {
        /* prefill is best-effort */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function toggle(value: string) {
    setGenres((cur) =>
      cur.includes(value)
        ? cur.filter((g) => g !== value)
        : cur.length < MAX_FAVORITE_GENRES
          ? [...cur, value]
          : cur,
    );
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    try {
      const res = await authFetch("/api/users/me/preferences", {
        method: "PUT",
        body: JSON.stringify({
          favorite_genres: genres,
          main_region: region,
          home_city: city.trim() || null,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      router.push("/onboarding/historial");
    } catch {
      setError(true);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-8">
      <fieldset>
        <legend className="text-sm font-medium text-white">{t("genresLabel")}</legend>
        <p className="mt-1 text-xs text-gray-500">{t("genresHint", { max: MAX_FAVORITE_GENRES })}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {GENRES.map((g) => {
            const on = genres.includes(g.value);
            return (
              <button
                key={g.value}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(g.value)}
                className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                  on
                    ? "border-palco-gold bg-palco-gold text-palco-dark"
                    : "border-palco-border text-gray-300 hover:border-palco-gold/60"
                }`}
              >
                {t(`genres.${g.key}`)}
              </button>
            );
          })}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium text-white">{t("regionLabel")}</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={region === r}
              onClick={() => setRegion(r)}
              className={`rounded-full border px-4 py-1.5 text-sm transition-colors ${
                region === r
                  ? "border-palco-gold bg-palco-gold text-palco-dark"
                  : "border-palco-border text-gray-300 hover:border-palco-gold/60"
              }`}
            >
              {tr(r)}
            </button>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="home-city" className="text-sm font-medium text-white">
          {t("cityLabel")}
        </label>
        <input
          id="home-city"
          value={city}
          maxLength={100}
          onChange={(e) => setCity(e.target.value)}
          placeholder={t("cityPlaceholder")}
          className="mt-2 w-full rounded-md border border-gray-700 bg-gray-900 px-3 py-2 text-white placeholder-gray-500 focus:border-palco-gold focus:outline-none focus:ring-1 focus:ring-palco-gold"
        />
        <p className="mt-1 text-xs text-gray-500">{t("cityHint")}</p>
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {t("saveError")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={busy}>
          {t("continue")}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => router.push("/onboarding/historial")}>
          {t("skip")}
        </Button>
      </div>
    </form>
  );
}
