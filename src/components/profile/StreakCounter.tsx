"use client";

import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";

export type StreakData = { current: number; active_this_week: boolean };

export function StreakCounter({ streak }: { streak: StreakData }) {
  const t = useTranslations("retention");
  const hint =
    streak.current === 0
      ? t("streakEmpty")
      : streak.active_this_week
        ? t("streakActive")
        : t("streakAtRisk");

  return (
    <Card aria-label={t("streakTitle")}>
      <h3 className="text-sm font-medium uppercase tracking-wide text-gray-500">
        {t("streakTitle")}
      </h3>
      <p className="mt-2 font-serif text-3xl font-bold text-palco-gold">
        {t("streakWeeks", { count: streak.current })}
      </p>
      <p className="mt-1 text-sm text-gray-400">{hint}</p>
    </Card>
  );
}
