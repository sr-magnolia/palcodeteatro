"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import type { PassportStop } from "@/lib/badges-logic";

const W = 360;
const H = 180;

const project = ([lon, lat]: [number, number]) => ({ x: lon + 180, y: 90 - lat });

/** Lightweight interactive SVG map (equirectangular grid) with one pin per visited city. */
export function PassportMap({ stops }: { stops: PassportStop[] }) {
  const t = useTranslations("passport");
  const [active, setActive] = useState<number | null>(null);
  const plotted = stops.flatMap((s, i) => (s.coords ? [{ s, i, ...project(s.coords) }] : []));
  const current = active !== null ? stops[active] : null;

  return (
    <div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={t("mapLabel")}
        className="w-full rounded-lg border border-white/10 bg-palco-surface-2"
      >
        {[-60, -30, 0, 30, 60].map((lat) => (
          <line key={`lat${lat}`} x1={0} x2={W} y1={90 - lat} y2={90 - lat} stroke="#ffffff14" strokeWidth={0.5} />
        ))}
        {[-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150].map((lon) => (
          <line key={`lon${lon}`} y1={0} y2={H} x1={lon + 180} x2={lon + 180} stroke="#ffffff14" strokeWidth={0.5} />
        ))}
        {plotted.map(({ s, i, x, y }) => (
          <g
            key={i}
            tabIndex={0}
            role="button"
            aria-label={t("stopLabel", { city: s.city, country: s.country, count: s.count })}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            onFocus={() => setActive(i)}
            onBlur={() => setActive(null)}
            onClick={() => setActive(i)}
            className="cursor-pointer outline-none"
          >
            <circle cx={x} cy={y} r={Math.min(7, 3 + s.count)} fill="#d4af37" fillOpacity={active === i ? 0.9 : 0.55} />
            <circle cx={x} cy={y} r={1.5} fill="#fff" />
          </g>
        ))}
      </svg>
      <p className="mt-2 min-h-5 text-sm text-gray-300" aria-live="polite">
        {current
          ? t("stopLabel", { city: current.city, country: current.country, count: current.count })
          : t("mapHint")}
      </p>
    </div>
  );
}
