"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { AffinityUser } from "@/lib/recommendations";

/** "High theatrical affinity" suggestions. Rendered only on the signed-in user's own profile. */
export function AffinityUsers({ username }: { username: string }) {
  const t = useTranslations("recommendations");
  const [users, setUsers] = useState<AffinityUser[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await getIdToken())) return;
      try {
        const me = await authFetch("/api/users/me");
        if (!me.ok) return;
        const { username: mine } = (await me.json()) as { username: string };
        if (mine !== username) return;
        const res = await authFetch("/api/recommendations");
        if (!res.ok) return;
        const data = (await res.json()) as { affinity_users: AffinityUser[] };
        if (!cancelled) setUsers(data.affinity_users);
      } catch {
        // Suggestions are optional; stay silent on failure.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!users) return null;

  return (
    <section className="mt-8" aria-label={t("affinityTitle")}>
      <Card>
        <h3 className="text-sm font-medium uppercase tracking-wide text-gray-500">
          {t("affinityTitle")}
        </h3>
        {users.length === 0 ? (
          <p className="mt-2 text-sm text-gray-400">{t("affinityEmpty")}</p>
        ) : (
          <ul className="mt-2 space-y-2">
            {users.map((u) => (
              <li key={u.id} className="flex flex-wrap items-baseline gap-x-3">
                <Link href={`/perfil/${u.username}`} className="text-white hover:text-palco-gold">
                  {u.display_name}
                </Link>
                <span className="text-sm text-gray-500">@{u.username}</span>
                <span className="ml-auto text-xs text-gray-500">
                  {t("commonChoices", { count: u.common_choices })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </section>
  );
}
