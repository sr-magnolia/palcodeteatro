"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { useRouter } from "@/i18n/navigation";
import { pickText } from "@/lib/catalog";
import { authFetch } from "@/lib/client-auth";
import type { ListSummary } from "@/lib/lists";
import type { Suggestion } from "@/lib/onboarding";

type Load = { kind: "loading" } | { kind: "error" } | { kind: "ready"; items: Suggestion[] };

/**
 * Step 4: three productions running near the user, addable to the wishlist.
 * Finishing marks onboarding as completed (step 5) and opens the profile,
 * which shows the progress indicator until 5 performances are registered.
 */
export function SuggestionsStep() {
  const t = useTranslations("onboarding");
  const tc = useTranslations("common");
  const locale = useLocale();
  const router = useRouter();
  const [load, setLoad] = useState<Load>({ kind: "loading" });
  const [added, setAdded] = useState<Set<number>>(new Set());
  const [pending, setPending] = useState<number | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await authFetch("/api/onboarding/suggestions");
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { data: Suggestion[] };
        if (!cancelled) setLoad({ kind: "ready", items: data.data });
      } catch {
        if (!cancelled) setLoad({ kind: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function addToWishlist(productionId: number) {
    setPending(productionId);
    setError(false);
    try {
      const listsRes = await authFetch("/api/lists");
      if (!listsRes.ok) throw new Error(String(listsRes.status));
      const lists = ((await listsRes.json()) as { data: ListSummary[] }).data;
      const wishlist = lists.find((l) => l.is_wishlist);
      if (!wishlist) throw new Error("no wishlist");
      const res = await authFetch(`/api/lists/${wishlist.id}/items`, {
        method: "POST",
        body: JSON.stringify({ production_id: productionId }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setAdded((cur) => new Set(cur).add(productionId));
    } catch {
      setError(true);
    } finally {
      setPending(null);
    }
  }

  async function finish() {
    setFinishing(true);
    setError(false);
    try {
      const res = await authFetch("/api/users/me/preferences", {
        method: "PUT",
        body: JSON.stringify({ onboarding_completed: true }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const { username } = (await res.json()) as { username: string };
      router.push(`/perfil/${username}`);
    } catch {
      setError(true);
      setFinishing(false);
    }
  }

  return (
    <div className="space-y-6">
      {load.kind === "loading" && <p className="text-gray-400">{tc("loading")}</p>}
      {load.kind === "error" && (
        <p role="alert" className="text-sm text-red-400">
          {t("suggestionsLoadError")}
        </p>
      )}
      {load.kind === "ready" && load.items.length === 0 && (
        <p className="text-sm text-gray-400">{t("suggestionsEmpty")}</p>
      )}
      {load.kind === "ready" && load.items.length > 0 && (
        <ul className="space-y-3">
          {load.items.map((s) => {
            const title = pickText(s.title_es, s.title_en, locale).text ?? "";
            const inWishlist = added.has(s.id);
            return (
              <li key={s.id}>
                <Card className="flex flex-wrap items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-lg text-white">{title}</p>
                    <p className="text-sm text-gray-500">
                      {s.theater_name ? `${s.theater_name} · ` : ""}
                      {s.city}, {s.country}
                    </p>
                  </div>
                  <RegionTag region={s.region} />
                  <Button
                    size="sm"
                    variant={inWishlist ? "ghost" : "secondary"}
                    loading={pending === s.id}
                    disabled={inWishlist}
                    onClick={() => addToWishlist(s.id)}
                  >
                    {inWishlist ? t("inWishlist") : t("addToWishlist")}
                  </Button>
                </Card>
              </li>
            );
          })}
        </ul>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-400">
          {t("saveError")}
        </p>
      )}
      <Button onClick={finish} loading={finishing}>
        {finishing ? t("finishing") : t("finish")}
      </Button>
    </div>
  );
}
