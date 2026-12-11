"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { MetricsDto } from "@/lib/metrics-logic";

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "error" }
  | { kind: "ready"; metrics: MetricsDto };

function Bar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="h-2 flex-1 rounded bg-palco-surface-2">
      <div className="h-2 rounded bg-palco-gold" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function AdminMetrics() {
  const t = useTranslations("metrics");
  const tc = useTranslations("common");
  const [state, setState] = useState<State>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!(await getIdToken())) return !cancelled && setState({ kind: "anonymous" });
      try {
        const res = await authFetch("/api/admin/metrics");
        if (cancelled) return;
        if (res.status === 401) return setState({ kind: "anonymous" });
        if (res.status === 403) return setState({ kind: "forbidden" });
        if (!res.ok) throw new Error(String(res.status));
        setState({ kind: "ready", metrics: (await res.json()) as MetricsDto });
      } catch {
        if (!cancelled) setState({ kind: "error" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === "loading") return <p className="text-gray-400">{tc("loading")}</p>;
  if (state.kind === "anonymous") {
    return (
      <p className="text-gray-400">
        {t("loginRequired")}{" "}
        <Link href="/login" className="text-palco-gold hover:underline">
          {t("login")}
        </Link>
      </p>
    );
  }
  if (state.kind === "forbidden") {
    return (
      <p role="alert" className="text-red-400">
        {t("forbidden")}
      </p>
    );
  }
  if (state.kind === "error") {
    return (
      <p role="alert" className="text-red-400">
        {t("loadError")}
      </p>
    );
  }

  const { signups_per_week, logs_per_region, top_productions } = state.metrics;
  const maxSignups = Math.max(0, ...signups_per_week.map((w) => w.count));
  const maxRegion = Math.max(0, ...logs_per_region.map((r) => r.count));
  const maxTop = Math.max(0, ...top_productions.map((p) => p.log_count));

  return (
    <div className="space-y-6">
      <Card className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-white">{t("signupsTitle")}</h2>
        <ul className="space-y-2">
          {signups_per_week.map((w) => (
            <li key={w.week_start} className="flex items-center gap-3 text-sm text-gray-300">
              <span className="w-24 shrink-0 text-xs text-gray-500">{w.week_start}</span>
              <Bar value={w.count} max={maxSignups} />
              <span className="w-10 text-right text-white">{w.count}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-white">{t("regionTitle")}</h2>
        <ul className="space-y-2">
          {logs_per_region.map((r) => (
            <li key={r.region} className="flex items-center gap-3 text-sm text-gray-300">
              <span className="w-32 shrink-0">{t(`region.${r.region}`)}</span>
              <Bar value={r.count} max={maxRegion} />
              <span className="w-10 text-right text-white">{r.count}</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-white">{t("topTitle")}</h2>
        {top_productions.length === 0 ? (
          <p className="text-sm text-gray-400">{t("empty")}</p>
        ) : (
          <ol className="space-y-2">
            {top_productions.map((p) => (
              <li key={p.production_id} className="flex items-center gap-3 text-sm text-gray-300">
                <span className="w-48 shrink-0 truncate text-white">{p.title}</span>
                <Bar value={p.log_count} max={maxTop} />
                <span className="w-10 text-right text-white">{p.log_count}</span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </div>
  );
}
