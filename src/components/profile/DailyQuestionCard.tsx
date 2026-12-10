"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { authFetch } from "@/lib/client-auth";
import type { DailyQuestionPayload } from "@/lib/daily";
import type { StreakData } from "@/components/profile/StreakCounter";

export function DailyQuestionCard({
  question: initial,
  onAnswered,
}: {
  question: DailyQuestionPayload;
  onAnswered: (streak: StreakData) => void;
}) {
  const t = useTranslations("retention");
  const locale = useLocale();
  const [question, setQuestion] = useState(initial);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const answered = question.my_answer !== null;

  async function answer(key: string) {
    setBusyKey(key);
    setError(null);
    try {
      const res = await authFetch(`/api/daily-question/${question.id}/answer`, {
        method: "POST",
        body: JSON.stringify({ answer: key }),
      });
      if (res.status === 409) throw new Error(t("alreadyAnswered"));
      if (!res.ok) throw new Error(t("answerError"));
      const data = (await res.json()) as { question: DailyQuestionPayload; streak: StreakData };
      setQuestion(data.question);
      onAnswered(data.streak);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("answerError"));
    } finally {
      setBusyKey(null);
    }
  }

  const label = (o: { label_es: string; label_en: string }) =>
    locale === "en" ? o.label_en : o.label_es;

  return (
    <Card aria-label={t("dailyQuestionTitle")}>
      <h3 className="text-sm font-medium uppercase tracking-wide text-gray-500">
        {t("dailyQuestionTitle")}
      </h3>
      <p className="mt-2 font-serif text-lg font-semibold text-white">
        {locale === "en" ? question.question_en : question.question_es}
      </p>

      {answered ? (
        <ul className="mt-3 space-y-2">
          {question.options.map((o) => (
            <li key={o.key}>
              <div className="flex justify-between gap-2 text-sm text-gray-300">
                <span>
                  {label(o)}
                  {o.key === question.my_answer && (
                    <span className="ml-2 text-xs text-palco-gold">({t("yourAnswer")})</span>
                  )}
                </span>
                <span className="text-gray-500">{o.percent}%</span>
              </div>
              <div
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={o.percent}
                className="mt-1 h-2 overflow-hidden rounded-full bg-palco-surface-2"
              >
                <div className="h-full bg-palco-gold" style={{ width: `${o.percent}%` }} />
              </div>
            </li>
          ))}
          <li className="pt-1 text-xs text-gray-500">{t("answerCount", { count: question.total })}</li>
        </ul>
      ) : (
        <>
          <p className="mt-1 text-sm text-gray-400">{t("dailyQuestionHint")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {question.options.map((o) => (
              <Button
                key={o.key}
                variant="secondary"
                size="sm"
                loading={busyKey === o.key}
                disabled={busyKey !== null}
                onClick={() => answer(o.key)}
              >
                {label(o)}
              </Button>
            ))}
          </div>
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-400">
          {error}
        </p>
      )}
    </Card>
  );
}
