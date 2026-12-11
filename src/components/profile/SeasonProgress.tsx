"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { CompanySeasonProgress } from "@/lib/season";

/** "Has visto X de Y obras de la temporada de [Compañía]". Own profile only. */
export function SeasonProgress({ username }: { username: string }) {
  const t = useTranslations("season");
  const [items, setItems] = useState<CompanySeasonProgress[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await getIdToken())) return;
      try {
        const me = await authFetch("/api/users/me");
        if (!me.ok) return;
        const { username: mine } = (await me.json()) as { username: string };
        if (mine !== username) return;
        const res = await authFetch("/api/season-progress");
        if (!res.ok) throw new Error("load");
        const body = (await res.json()) as { data: CompanySeasonProgress[] };
        if (!cancelled) setItems(body.data);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (error) {
    return (
      <p role="alert" className="mt-6 text-sm text-red-400">
        {t("loadError")}
      </p>
    );
  }
  if (!items) return null;

  return (
    <section className="mt-8" aria-label={t("title")}>
      <h2 className="mb-3 font-serif text-2xl font-semibold text-white">{t("title")}</h2>
      {items.length === 0 ? (
        <p className="text-sm text-gray-400">{t("empty")}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {items.map((c) => (
            <li key={c.company_id}>
              <Card>
                <p className="text-sm text-white">
                  {t("progress", { seen: c.seen, total: c.total, company: c.company_name })}
                </p>
                <div
                  role="progressbar"
                  aria-valuemin={0}
                  aria-valuemax={c.total}
                  aria-valuenow={c.seen}
                  className="mt-2 h-2 overflow-hidden rounded-full bg-palco-surface-2"
                >
                  <div
                    className="h-full bg-palco-gold"
                    style={{ width: `${c.total === 0 ? 0 : (c.seen / c.total) * 100}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-gray-500">
                  {t("remaining", { count: c.remaining })}
                </p>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
