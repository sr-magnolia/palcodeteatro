"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { PassportMap } from "@/components/passport/PassportMap";
import { authFetch } from "@/lib/client-auth";
import type { BadgesResponse } from "@/lib/badges";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "signin" }
  | { kind: "ready"; data: BadgesResponse };

/**
 * Badges and passport map. With `userId` it shows that user's passport
 * (public data); without it, the signed-in user's own.
 */
export function Passport({ userId }: { userId?: number }) {
  const t = useTranslations("passport");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        let id = userId;
        if (id === undefined) {
          const me = await authFetch("/api/users/me");
          if (me.status === 401) {
            if (!cancelled) setState({ kind: "signin" });
            return;
          }
          if (!me.ok) throw new Error("me");
          id = ((await me.json()) as { id: number }).id;
        }
        const res = await fetch(`/api/badges/${id}`);
        if (!res.ok) throw new Error("badges");
        const data = (await res.json()) as BadgesResponse;
        if (!cancelled) setState({ kind: "ready", data });
      } catch {
        if (!cancelled) setState({ kind: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (state.kind === "loading") return <p className="text-gray-400">{tc("loading")}</p>;
  if (state.kind === "signin") return <p className="text-gray-400">{t("signIn")}</p>;
  if (state.kind === "error") {
    return (
      <p role="alert" className="text-red-400">
        {t("loadError")}
      </p>
    );
  }

  const { badges, passport } = state.data;
  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("badges")}</h2>
        {badges.length === 0 ? (
          <p className="text-sm text-gray-400">{t("noBadges")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {badges.map((b) => (
              <li key={b.slug}>
                <Card className="flex items-center gap-3">
                  <span className="text-3xl" aria-hidden>
                    {b.icon}
                  </span>
                  <div>
                    <p className="font-medium text-white">{locale === "en" ? b.name_en : b.name_es}</p>
                    <p className="text-xs text-gray-500">{t(`desc.${b.slug}` as never)}</p>
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("map")}</h2>
        {passport.map_active ? (
          <PassportMap stops={passport.stops} />
        ) : (
          <Card>
            <p className="text-sm text-gray-400">{t("mapLocked")}</p>
          </Card>
        )}
      </section>
    </div>
  );
}
