"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import { DYNAMIC_TYPES, type DynamicTypeValue } from "@/lib/producer-dashboard-logic";

type Dynamic = {
  id: number;
  type: DynamicTypeValue;
  title: string;
  description: string | null;
  status: "pending" | "active" | "paused" | "ended";
  starts_at: string;
  ends_at: string;
  completions: number;
  progress: number;
  conditions: { target?: number };
};

type DashboardData = {
  production: { id: number; title_es: string; title_en: string };
  registered_spectators: number;
  average_rating: number | null;
  rated_reviews: number;
  reviews_per_week: { week: string; reviews: number }[];
  cities: { city: string; spectators: number }[];
  dynamics: Dynamic[];
};

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "notFound" }
  | { kind: "error" }
  | { kind: "ready"; data: DashboardData };

export function ProducerDashboard({ productionId }: { productionId: number }) {
  const t = useTranslations("producerDashboard");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [exportError, setExportError] = useState(false);

  const load = useCallback(async () => {
    if (!(await getIdToken())) return setState({ kind: "anonymous" });
    try {
      const res = await authFetch(`/api/productions/${productionId}/dashboard`);
      if (res.status === 401) return setState({ kind: "anonymous" });
      if (res.status === 403) return setState({ kind: "forbidden" });
      if (res.status === 404) return setState({ kind: "notFound" });
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "ready", data: (await res.json()) as DashboardData });
    } catch {
      setState({ kind: "error" });
    }
  }, [productionId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function exportCsv() {
    setExportError(false);
    try {
      const res = await authFetch(`/api/productions/${productionId}/export`);
      if (!res.ok) throw new Error(String(res.status));
      const url = URL.createObjectURL(await res.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `production-${productionId}-engagement.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setExportError(true);
    }
  }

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
  if (state.kind !== "ready") {
    const msg = { forbidden: t("forbidden"), notFound: t("notFound"), error: t("loadError") }[
      state.kind
    ];
    return (
      <p role="alert" className="text-red-400">
        {msg}
      </p>
    );
  }

  const d = state.data;
  const name = locale === "en" ? d.production.title_en : d.production.title_es;
  const typeLabel: Record<DynamicTypeValue, string> = {
    comeback_challenge: t("type_comeback_challenge"),
    group_checkin: t("type_group_checkin"),
    premiere_critic: t("type_premiere_critic"),
    season_marathon: t("type_season_marathon"),
  };
  const statusLabel: Record<Dynamic["status"], string> = {
    pending: t("status_pending"),
    active: t("status_active"),
    paused: t("status_paused"),
    ended: t("status_ended"),
  };
  const h2 = "mb-4 font-serif text-2xl font-semibold text-white";

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-lg text-gray-300">{name}</p>
        <div className="text-right">
          <Button variant="secondary" onClick={exportCsv}>
            {t("export")}
          </Button>
          <p className="mt-1 text-xs text-gray-500">{t("exportHint")}</p>
          {exportError && (
            <p role="alert" className="text-xs text-red-400">
              {t("exportError")}
            </p>
          )}
        </div>
      </div>

      <section className="grid gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-sm text-gray-400">{t("spectators")}</p>
          <p className="text-3xl font-semibold text-white">{d.registered_spectators}</p>
        </Card>
        <Card>
          <p className="text-sm text-gray-400">{t("averageRating")}</p>
          <p className="text-3xl font-semibold text-white">
            {d.average_rating !== null ? `★ ${d.average_rating.toFixed(1)}` : t("noRating")}
          </p>
          <p className="text-xs text-gray-500">
            {d.rated_reviews} {t("ratedReviews")}
          </p>
        </Card>
      </section>

      <section>
        <h2 className={h2}>{t("reviewsPerWeek")}</h2>
        {d.reviews_per_week.length === 0 ? (
          <p className="text-sm text-gray-400">{t("reviewsEmpty")}</p>
        ) : (
          <ul className="space-y-1 text-sm text-gray-300">
            {d.reviews_per_week.map((w) => (
              <li key={w.week}>
                {t("weekOf")} {new Date(`${w.week}T00:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC" })}
                : <span className="text-white">{w.reviews}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className={h2}>{t("cities")}</h2>
        {d.cities.length === 0 ? (
          <p className="text-sm text-gray-400">{t("citiesEmpty")}</p>
        ) : (
          <ol className="space-y-1 text-sm text-gray-300">
            {d.cities.map((c) => (
              <li key={c.city}>
                {c.city}: <span className="text-white">{c.spectators}</span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section>
        <h2 className={h2}>{t("dynamicsTitle")}</h2>
        {d.dynamics.length === 0 ? (
          <p className="text-sm text-gray-400">{t("dynamicsEmpty")}</p>
        ) : (
          <ul className="space-y-3">
            {d.dynamics.map((dyn) => (
              <li key={dyn.id}>
                <Card className="space-y-2">
                  <p className="font-medium text-white">
                    {dyn.title} · {typeLabel[dyn.type]}
                  </p>
                  <p className="text-xs text-gray-400">
                    {statusLabel[dyn.status]} · {new Date(dyn.starts_at).toLocaleDateString(locale)} –{" "}
                    {new Date(dyn.ends_at).toLocaleDateString(locale)}
                  </p>
                  <div
                    role="progressbar"
                    aria-label={t("progress")}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={dyn.progress}
                    className="h-2 overflow-hidden rounded bg-palco-surface-2"
                  >
                    <div className="h-full bg-palco-gold" style={{ width: `${dyn.progress}%` }} />
                  </div>
                  <p className="text-xs text-gray-400">
                    {dyn.completions} {t("completions")}
                    {dyn.conditions?.target ? ` / ${dyn.conditions.target} ${t("target")}` : ""} ({dyn.progress}%)
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}
        <DynamicForm productionId={productionId} onCreated={load} />
      </section>
    </div>
  );
}

function DynamicForm({ productionId, onCreated }: { productionId: number; onCreated: () => void }) {
  const t = useTranslations("producerDashboard");
  const [type, setType] = useState<DynamicTypeValue>("comeback_challenge");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [target, setTarget] = useState(10);
  const [visits, setVisits] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<"created" | "error" | null>(null);

  const typeLabel: Record<DynamicTypeValue, string> = {
    comeback_challenge: t("type_comeback_challenge"),
    group_checkin: t("type_group_checkin"),
    premiere_critic: t("type_premiere_critic"),
    season_marathon: t("type_season_marathon"),
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await authFetch(`/api/productions/${productionId}/dynamics`, {
        method: "POST",
        body: JSON.stringify({
          type,
          title,
          ...(description.trim() ? { description } : {}),
          conditions: { target, ...(visits ? { required_visits: Number(visits) } : {}) },
          starts_at: startsAt,
          ends_at: endsAt,
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setTitle("");
      setDescription("");
      setResult("created");
      onCreated();
    } catch {
      setResult("error");
    } finally {
      setBusy(false);
    }
  }

  const field = "rounded-md border border-palco-border bg-palco-surface-2 px-2 text-sm text-white";
  const label = "flex flex-col gap-1 text-sm text-gray-300";
  return (
    <form onSubmit={submit} className="mt-6 space-y-3">
      <h3 className="font-serif text-xl text-white">{t("newDynamic")}</h3>
      <label className={label}>
        {t("typeLabel")}
        <select
          value={type}
          onChange={(e) => setType(e.target.value as DynamicTypeValue)}
          className={`h-9 ${field}`}
        >
          {DYNAMIC_TYPES.map((v) => (
            <option key={v} value={v}>
              {typeLabel[v]}
            </option>
          ))}
        </select>
      </label>
      <label className={label}>
        {t("titleLabel")}
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
          maxLength={120}
          className={`h-9 ${field}`}
        />
      </label>
      <label className={label}>
        {t("descriptionLabel")}
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={1000}
          rows={3}
          className={`py-2 ${field}`}
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={label}>
          {t("targetLabel")}
          <input
            type="number"
            min={1}
            max={1000000}
            value={target}
            onChange={(e) => setTarget(Number(e.target.value))}
            required
            className={`h-9 ${field}`}
          />
        </label>
        <label className={label}>
          {t("visitsLabel")}
          <input
            type="number"
            min={1}
            max={100}
            value={visits}
            onChange={(e) => setVisits(e.target.value)}
            className={`h-9 ${field}`}
          />
        </label>
        <label className={label}>
          {t("startsLabel")}
          <input
            type="date"
            value={startsAt}
            onChange={(e) => setStartsAt(e.target.value)}
            required
            className={`h-9 ${field}`}
          />
        </label>
        <label className={label}>
          {t("endsLabel")}
          <input
            type="date"
            value={endsAt}
            min={startsAt || undefined}
            onChange={(e) => setEndsAt(e.target.value)}
            required
            className={`h-9 ${field}`}
          />
        </label>
      </div>
      <Button type="submit" loading={busy}>
        {busy ? t("creating") : t("create")}
      </Button>
      {result === "created" && <p className="text-sm text-green-400">{t("created")}</p>}
      {result === "error" && (
        <p role="alert" className="text-sm text-red-400">
          {t("createError")}
        </p>
      )}
    </form>
  );
}
