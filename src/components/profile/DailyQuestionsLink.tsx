"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { authFetch } from "@/lib/client-auth";

/**
 * Profile option that opens the daily-question tools. Shown only on the signed-in
 * user's own profile, and only to admins and verified producers.
 */
export function DailyQuestionsLink({ username }: { username: string }) {
  const t = useTranslations("adminDailyQuestion");
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await authFetch("/api/users/me");
        if (!res.ok) return;
        const me = (await res.json()) as {
          username?: string | null;
          is_admin?: boolean;
          is_producer?: boolean;
        };
        if (!cancelled) {
          setAllowed(me.username === username && (me.is_admin === true || me.is_producer === true));
        }
      } catch {
        // No session or network error: render nothing.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!allowed) return null;

  return (
    <Link href="/perfil/preguntas-del-dia" className="text-sm text-palco-gold hover:underline">
      {t("link")}
    </Link>
  );
}
