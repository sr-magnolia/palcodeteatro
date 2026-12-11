"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import { RECOGNITION_TYPES, type RecognitionTypeValue } from "@/lib/actor-panel-logic";
import type { TopFan } from "@/lib/actor-panel";

type PanelData = {
  productions: {
    production_id: number;
    title_es: string;
    title_en: string;
    unique_spectators: number;
    cities: { city: string; unique_spectators: number }[];
  }[];
  fans: TopFan[];
  reviews: {
    id: number;
    title_es: string;
    title_en: string;
    overall_score: number | null;
    review_text: string | null;
    has_spoiler: boolean;
    created_at: string;
  }[];
};

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "error" }
  | { kind: "ready"; data: PanelData };

export function ActorPanel() {
  const t = useTranslations("actorPanel");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    if (!(await getIdToken())) return setState({ kind: "anonymous" });
    try {
      const res = await authFetch("/api/actor/audience");
      if (res.status === 401) return setState({ kind: "anonymous" });
      if (res.status === 403) return setState({ kind: "forbidden" });
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "ready", data: (await res.json()) as PanelData });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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
  if (state.kind === "forbidden" || state.kind === "error") {
    return (
      <p role="alert" className="text-red-400">
        {state.kind === "forbidden" ? t("forbidden") : t("loadError")}
      </p>
    );
  }

  const { productions, fans, reviews } = state.data;
  const title = (p: { title_es: string; title_en: string }) =>
    locale === "en" ? p.title_en : p.title_es;
  const topFans = fans.filter((f) => f.is_top);

  return (
    <div className="space-y-10">
      <section>
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("audienceTitle")}</h2>
        {productions.length === 0 ? (
          <p className="text-sm text-gray-400">{t("audienceEmpty")}</p>
        ) : (
          <ul className="space-y-3">
            {productions.map((p) => (
              <li key={p.production_id}>
                <Card className="space-y-2">
                  <p className="font-medium text-white">
                    {title(p)} · {p.unique_spectators} {t("spectators")}
                  </p>
                  <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-400">
                    {p.cities.map((c) => (
                      <li key={c.city}>
                        {c.city}: {c.unique_spectators}
                      </li>
                    ))}
                  </ul>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("fansTitle")}</h2>
        {fans.length === 0 ? (
          <p className="text-sm text-gray-400">{t("fansEmpty")}</p>
        ) : (
          <>
            <ol className="space-y-2">
              {fans.map((f) => (
                <li key={f.user_id}>
                  <Card className="flex items-center justify-between">
                    <span className="text-white">
                      {f.display_name}
                      {f.username ? ` (@${f.username})` : ""}
                      {f.is_top && <span className="ml-2 text-xs text-palco-gold">{t("topFan")}</span>}
                    </span>
                    <span className="text-sm text-gray-400">
                      {f.visits} {t("visits")}
                    </span>
                  </Card>
                </li>
              ))}
            </ol>
            <RecognitionForm topFans={topFans} />
          </>
        )}
      </section>

      <section>
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("reviewsTitle")}</h2>
        {reviews.length === 0 ? (
          <p className="text-sm text-gray-400">{t("reviewsEmpty")}</p>
        ) : (
          <ul className="space-y-3">
            {reviews.map((r) => (
              <li key={r.id}>
                <Card className="space-y-1">
                  <p className="text-sm text-gray-400">
                    {title(r)}
                    {r.overall_score !== null ? ` · ★ ${r.overall_score}` : ""} ·{" "}
                    {new Date(r.created_at).toLocaleDateString(locale)}
                  </p>
                  {r.has_spoiler && <p className="text-xs text-amber-400">{t("spoiler")}</p>}
                  <p className="whitespace-pre-line text-gray-200">{r.review_text ?? t("noText")}</p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function RecognitionForm({ topFans }: { topFans: TopFan[] }) {
  const t = useTranslations("actorPanel");
  const [fanId, setFanId] = useState(topFans[0]?.user_id ?? 0);
  const [type, setType] = useState<RecognitionTypeValue>("public_thanks");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<"sent" | "error" | null>(null);

  const typeLabel: Record<RecognitionTypeValue, string> = {
    public_thanks: t("typePublicThanks"),
    badge: t("typeBadge"),
    dm: t("typeDm"),
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setResult(null);
    try {
      const res = await authFetch("/api/actor/recognitions", {
        method: "POST",
        body: JSON.stringify({
          fan_user_id: fanId,
          type,
          ...(message.trim() ? { message: message.trim() } : {}),
        }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setMessage("");
      setResult("sent");
    } catch {
      setResult("error");
    } finally {
      setBusy(false);
    }
  }

  if (topFans.length === 0) return null;
  const field = "rounded-md border border-palco-border bg-palco-surface-2 px-2 text-sm text-white";
  return (
    <form onSubmit={submit} className="mt-6 space-y-3">
      <h3 className="font-serif text-xl text-white">{t("recognitionTitle")}</h3>
      <label className="flex flex-col gap-1 text-sm text-gray-300">
        {t("recognitionTo")}
        <select value={fanId} onChange={(e) => setFanId(Number(e.target.value))} className={`h-9 ${field}`}>
          {topFans.map((f) => (
            <option key={f.user_id} value={f.user_id}>
              {f.display_name}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm text-gray-300">
        {t("typeLabel")}
        <select
          value={type}
          onChange={(e) => setType(e.target.value as RecognitionTypeValue)}
          className={`h-9 ${field}`}
        >
          {RECOGNITION_TYPES.map((v) => (
            <option key={v} value={v}>
              {typeLabel[v]}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-sm text-gray-300">
        {t("messageLabel")}
        <textarea
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={1000}
          required={type !== "badge"}
          rows={3}
          className={`py-2 ${field}`}
        />
      </label>
      <Button type="submit" loading={busy}>
        {busy ? t("sending") : t("send")}
      </Button>
      {result === "sent" && <p className="text-sm text-green-400">{t("sent")}</p>}
      {result === "error" && (
        <p role="alert" className="text-sm text-red-400">
          {t("sendError")}
        </p>
      )}
    </form>
  );
}
