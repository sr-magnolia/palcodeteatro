"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { AdminDailyQuestions } from "@/components/profile/AdminDailyQuestions";
import { DailyQuestionCard } from "@/components/profile/DailyQuestionCard";
import { OnThisDayCard, type OnThisDayEntry } from "@/components/profile/OnThisDayCard";
import { StreakCounter, type StreakData } from "@/components/profile/StreakCounter";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { DailyQuestionPayload } from "@/lib/daily";

type Data = {
  entries: OnThisDayEntry[];
  question: DailyQuestionPayload | null;
  streak: StreakData;
  /** Admins and verified producers can upload daily questions. */
  canManageQuestions: boolean;
};

function localDateParam(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Daily-retention cards. Rendered only on the signed-in user's own profile. */
export function RetentionSection({ username }: { username: string }) {
  const t = useTranslations("retention");
  const locale = useLocale();
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await getIdToken())) return;
      try {
        const me = await authFetch("/api/users/me");
        if (!me.ok) return;
        const { username: mine, is_admin, is_producer } = (await me.json()) as {
          username: string;
          is_admin?: boolean;
          is_producer?: boolean;
        };
        if (mine !== username) return;

        const [otd, q, s] = await Promise.all([
          authFetch(`/api/diary/on-this-day?date=${localDateParam()}`),
          authFetch(`/api/daily-question?lang=${locale === "en" ? "en" : "es"}`),
          authFetch("/api/streak"),
        ]);
        if (!otd.ok || !s.ok || (!q.ok && q.status !== 404)) throw new Error("load");
        const next: Data = {
          entries: ((await otd.json()) as { data: OnThisDayEntry[] }).data,
          question: q.ok ? ((await q.json()) as DailyQuestionPayload) : null,
          streak: (await s.json()) as StreakData,
          canManageQuestions: is_admin === true || is_producer === true,
        };
        if (!cancelled) setData(next);
      } catch {
        if (!cancelled) setError(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username, locale]);

  if (error) {
    return (
      <p role="alert" className="mt-6 text-sm text-red-400">
        {t("loadError")}
      </p>
    );
  }
  if (!data) return null;

  return (
    <section className="mt-8 grid gap-4 sm:grid-cols-2">
      <StreakCounter streak={data.streak} />
      {data.question && (
        <DailyQuestionCard
          question={data.question}
          onAnswered={(streak) => setData((d) => (d ? { ...d, streak } : d))}
        />
      )}
      {data.canManageQuestions && (
        <div className="sm:col-span-2">
          <AdminDailyQuestions />
        </div>
      )}
      <div className="sm:col-span-2">
        <OnThisDayCard entries={data.entries} />
      </div>
    </section>
  );
}
