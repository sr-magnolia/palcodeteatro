"use client";

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart as RechartsRadarChart,
  ResponsiveContainer,
} from "recharts";
import { useTranslations } from "next-intl";
import type { ReviewCategoryValue } from "@/lib/review-constants";

/** Minimum number of ratings a category needs before its average is shown. */
export const MIN_RATINGS = 3;

export type CategoryAverage = {
  category: ReviewCategoryValue;
  average: number | null;
  count: number;
};

const CATEGORY_KEYS = {
  text: "categoryText",
  performance: "categoryPerformance",
  direction: "categoryDirection",
  scenography: "categoryScenography",
  costume: "categoryCostume",
  lighting: "categoryLighting",
  sound: "categorySound",
} as const;

export function hasEnoughData(c: CategoryAverage) {
  return c.average !== null && c.count >= MIN_RATINGS;
}

export function RadarChart({
  averages,
  className = "",
}: {
  averages: CategoryAverage[];
  className?: string;
}) {
  const t = useTranslations("review");

  const data = averages.map((c) => ({
    label: t(CATEGORY_KEYS[c.category]),
    // Categories under the threshold are plotted at 0 and flagged in the list.
    value: hasEnoughData(c) ? (c.average as number) : 0,
  }));
  const anyData = averages.some(hasEnoughData);

  return (
    <div className={className}>
      <div className="h-72 w-full" role="img" aria-label={t("radarTitle")}>
        {anyData && (
          <ResponsiveContainer width="100%" height="100%">
            <RechartsRadarChart data={data} outerRadius="70%">
              <PolarGrid stroke="#3f3f46" />
              <PolarAngleAxis dataKey="label" tick={{ fill: "#d1d5db", fontSize: 12 }} />
              <PolarRadiusAxis
                angle={90}
                domain={[0, 5]}
                tickCount={6}
                tick={{ fill: "#6b7280", fontSize: 10 }}
                axisLine={false}
              />
              <Radar
                dataKey="value"
                stroke="#d4af37"
                fill="#d4af37"
                fillOpacity={0.35}
                isAnimationActive={false}
              />
            </RechartsRadarChart>
          </ResponsiveContainer>
        )}
        {!anyData && (
          <p className="flex h-full items-center justify-center text-sm text-gray-400">
            {t("fewData")}
          </p>
        )}
      </div>

      <ul className="mt-4 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
        {averages.map((c) => (
          <li key={c.category} className="flex justify-between gap-3">
            <span className="text-gray-300">{t(CATEGORY_KEYS[c.category])}</span>
            {hasEnoughData(c) ? (
              <span className="text-white">
                {(c.average as number).toFixed(1)}{" "}
                <span className="text-xs text-gray-500">({c.count})</span>
              </span>
            ) : (
              <span className="text-xs italic text-gray-500">{t("fewData")}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
