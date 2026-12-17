"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { authFetch } from "@/lib/client-auth";
import type { DailyQuestionPayload } from "@/lib/daily";
import type { StreakData } from "@/components/profile/StreakCounter";

const CONFETTI_COLORS = ["#d4af37", "#f5d76e", "#e94f64", "#4fc3f7", "#81c784", "#ba68c8"];

type ConfettiPiece = { x: number; y: number; r: number; delay: number; color: string };

function makeConfetti(count = 28): ConfettiPiece[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 80 + Math.random() * 90;
    return {
      x: Math.cos(angle) * dist,
      y: Math.sin(angle) * dist - 30,
      r: (Math.random() - 0.5) * 720,
      delay: Math.random() * 0.15,
      color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    };
  });
}

export function DailyQuestionCard({
  question: initial,
  onAnswered,
}: {
  question: DailyQuestionPayload;
  onAnswered: (streak: StreakData) => void;
}) {
  const t = useTranslations("retention");
  const [question, setQuestion] = useState(initial);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confetti, setConfetti] = useState<ConfettiPiece[] | null>(null);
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
      if (data.question.correct_answer !== null && data.question.correct_answer === key) {
        setConfetti(makeConfetti());
      }
      onAnswered(data.streak);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("answerError"));
    } finally {
      setBusyKey(null);
    }
  }

  return (
    <div className="relative">
      <Card aria-label={t("dailyQuestionTitle")}>
        <h3 className="text-sm font-medium uppercase tracking-wide text-gray-500">
          {t("dailyQuestionTitle")}
        </h3>
        <p className="mt-2 font-serif text-lg font-semibold text-white">{question.question}</p>

        {answered ? (
          <ul className="mt-3 space-y-2">
            {question.correct_answer !== null && (
              <li
                role="status"
                className={`text-sm font-medium ${
                  question.my_answer === question.correct_answer
                    ? "text-green-400"
                    : "text-gray-400"
                }`}
              >
                {question.my_answer === question.correct_answer
                  ? t("answerCorrect")
                  : t("answerIncorrect")}
              </li>
            )}
            {question.options.map((o) => (
              <li key={o.key}>
                <div className="flex justify-between gap-2 text-sm text-gray-300">
                  <span>
                    {o.label}
                    {o.key === question.my_answer && (
                      <span className="ml-2 text-xs text-palco-gold">({t("yourAnswer")})</span>
                    )}
                    {o.key === question.correct_answer && (
                      <span className="ml-2 text-xs text-green-400">✓ {t("correctAnswer")}</span>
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
            <li className="pt-1 text-xs text-gray-500">
              {t("answerCount", { count: question.total })}
            </li>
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
                  {o.label}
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
      {confetti && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
          {confetti.map((p, i) => (
            <span
              key={i}
              className="confetti-piece"
              style={
                {
                  "--x": `${p.x}px`,
                  "--y": `${p.y}px`,
                  "--r": `${p.r}deg`,
                  "--delay": `${p.delay}s`,
                  "--color": p.color,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
