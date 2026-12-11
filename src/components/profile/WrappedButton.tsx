"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { WrappedStats } from "@/lib/wrapped-logic";

type Result = { stats: WrappedStats; url: string };

/** On-demand yearly Wrapped card. Rendered only on the signed-in user's own profile. */
export function WrappedButton({ username }: { username: string }) {
  const t = useTranslations("wrapped");
  const [isOwner, setIsOwner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const year = new Date().getFullYear();

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await getIdToken())) return;
      try {
        const me = await authFetch("/api/users/me");
        if (!me.ok) return;
        const { username: mine } = (await me.json()) as { username: string };
        if (!cancelled) setIsOwner(mine === username);
      } catch {
        /* not signed in: no button */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!isOwner) return null;

  async function generate() {
    setBusy(true);
    setError(false);
    try {
      const res = await authFetch("/api/wrapped", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ year, format: "story" }),
      });
      if (!res.ok) throw new Error("wrapped");
      setResult((await res.json()) as Result);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="mt-8" aria-label={t("title", { year })}>
      <Card>
        <h3 className="text-sm font-medium uppercase tracking-wide text-gray-500">
          {t("title", { year })}
        </h3>
        <p className="mt-1 text-sm text-gray-400">{t("hint")}</p>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={busy}
          className="mt-3 rounded-full bg-palco-gold px-4 py-2 text-sm font-medium text-black disabled:opacity-60"
        >
          {busy ? t("generating") : t("generate", { year })}
        </button>
        {error && (
          <p role="alert" className="mt-2 text-sm text-red-400">
            {t("error")}
          </p>
        )}
        {result && (
          <div className="mt-4 space-y-2">
            <p className="text-sm text-gray-300">
              {t("summary", {
                plays: result.stats.total_plays,
                countries: result.stats.countries.length,
              })}
            </p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={result.url} alt={t("title", { year })} className="max-w-xs rounded-lg" />
            <a
              href={result.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-palco-gold hover:underline"
            >
              {t("open")}
            </a>
          </div>
        )}
      </Card>
    </section>
  );
}
