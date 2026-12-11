"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ProductionPicker } from "@/components/identity/ProductionPicker";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { playTitle } from "@/lib/catalog";
import { authFetch, getIdToken } from "@/lib/client-auth";
import { formatDate } from "@/lib/format";
import type { IdentityPayload, IdentityRankings, ProductionRef } from "@/lib/identity";

type GameKey = "dream_role" | "thousand_times" | "would_live_in";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; data: IdentityPayload; signedIn: boolean };

export function IdentityGames() {
  const t = useTranslations("identity");
  const tc = useTranslations("common");
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    try {
      const signedIn = !!(await getIdToken());
      const res = await authFetch("/api/games/identity");
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "ready", data: (await res.json()) as IdentityPayload, signedIn });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.kind === "loading") return <p className="text-gray-400">{tc("loading")}</p>;
  if (state.kind === "error") {
    return (
      <p role="alert" className="text-red-400">
        {t("loadError")}
      </p>
    );
  }

  const { data, signedIn } = state;
  return (
    <div className="space-y-10">
      {!signedIn || !data.me ? (
        <p className="text-gray-400">
          {t("loginRequired")}{" "}
          <Link href="/login" className="text-palco-gold hover:underline">
            {t("login")}
          </Link>
        </p>
      ) : (
        <MyGames
          me={data.me}
          onSaved={(payload) => setState({ kind: "ready", data: payload, signedIn })}
        />
      )}
      <Rankings rankings={data.rankings} />
    </div>
  );
}

function MyGames({
  me,
  onSaved,
}: {
  me: NonNullable<IdentityPayload["me"]>;
  onSaved: (payload: IdentityPayload) => void;
}) {
  const t = useTranslations("identity");
  const locale = useLocale();
  const [editing, setEditing] = useState<GameKey | null>(null);
  const [pendingLive, setPendingLive] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = (p: ProductionRef) => playTitle(p.play, locale).text ?? "";

  async function save(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch("/api/games/identity", {
        method: "POST",
        body: JSON.stringify(body),
      });
      if (res.status === 409) throw new Error(t("lockedError"));
      if (!res.ok) throw new Error(t("saveError"));
      onSaved((await res.json()) as IdentityPayload);
      setEditing(null);
      setPendingLive(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("saveError"));
    } finally {
      setBusy(false);
    }
  }

  const locked = me.thousand_times?.locked_until ?? null;
  const toggle = (key: GameKey) => {
    setError(null);
    setPendingLive(null);
    setEditing(editing === key ? null : key);
  };

  const protagonistLabel = (v: boolean | null) =>
    v === null ? null : v ? t("protagonistValue") : t("supportingValue");

  return (
    <section className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-3">
        <Card aria-label={t("dreamRoleTitle")}>
          <h2 className="font-serif text-xl font-semibold text-white">{t("dreamRoleTitle")}</h2>
          <p className="mt-1 text-sm text-gray-400">{t("dreamRoleDescription")}</p>
          <p className="mt-3 text-sm text-palco-gold">
            {me.dream_role
              ? t("dreamRoleValue", {
                  character: me.dream_role.character,
                  title: title(me.dream_role.production),
                })
              : t("none")}
          </p>
          <Button className="mt-3" size="sm" variant="secondary" onClick={() => toggle("dream_role")}>
            {me.dream_role ? t("change") : t("choose")}
          </Button>
          {editing === "dream_role" && (
            <ProductionPicker
              withCharacter
              busy={busy}
              onCancel={() => setEditing(null)}
              onPick={(id, character) =>
                void save({ dream_role: { production_id: id, character } })
              }
            />
          )}
        </Card>

        <Card aria-label={t("thousandTimesTitle")}>
          <h2 className="font-serif text-xl font-semibold text-white">{t("thousandTimesTitle")}</h2>
          <p className="mt-1 text-sm text-gray-400">{t("thousandTimesDescription")}</p>
          <p className="mt-3 text-sm text-palco-gold">
            {me.thousand_times ? title(me.thousand_times.production) : t("none")}
          </p>
          {locked ? (
            <p className="mt-2 text-xs text-gray-500">
              {t("lockedUntil", { date: formatDate(locked, locale) })}
            </p>
          ) : (
            <Button
              className="mt-3"
              size="sm"
              variant="secondary"
              onClick={() => toggle("thousand_times")}
            >
              {me.thousand_times ? t("change") : t("choose")}
            </Button>
          )}
          {editing === "thousand_times" && !locked && (
            <ProductionPicker
              busy={busy}
              onCancel={() => setEditing(null)}
              onPick={(id) => void save({ thousand_times: { production_id: id } })}
            />
          )}
          {me.history.length > 0 && (
            <div className="mt-4">
              <h3 className="text-xs font-medium uppercase tracking-wide text-gray-500">
                {t("historyTitle")}
              </h3>
              <ul className="mt-1 space-y-1 text-xs text-gray-400">
                {me.history.map((h, i) => (
                  <li key={`${h.production.id}-${h.chosen_at}-${i}`}>
                    {formatDate(h.chosen_at, locale)} · {title(h.production)}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card aria-label={t("wouldLiveTitle")}>
          <h2 className="font-serif text-xl font-semibold text-white">{t("wouldLiveTitle")}</h2>
          <p className="mt-1 text-sm text-gray-400">{t("wouldLiveDescription")}</p>
          <p className="mt-3 text-sm text-palco-gold">
            {me.would_live_in ? title(me.would_live_in.production) : t("none")}
          </p>
          {me.would_live_in && protagonistLabel(me.would_live_in.protagonist) && (
            <p className="text-xs text-gray-400">{protagonistLabel(me.would_live_in.protagonist)}</p>
          )}
          <Button className="mt-3" size="sm" variant="secondary" onClick={() => toggle("would_live_in")}>
            {me.would_live_in ? t("change") : t("choose")}
          </Button>
          {editing === "would_live_in" && pendingLive === null && (
            <ProductionPicker
              busy={busy}
              onCancel={() => setEditing(null)}
              onPick={(id) => setPendingLive(id)}
            />
          )}
          {editing === "would_live_in" && pendingLive !== null && (
            <div className="mt-3 space-y-2 rounded-md border border-palco-border bg-palco-dark p-3">
              <p className="text-sm text-gray-300">{t("protagonistQuestion")}</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: t("protagonist"), value: true },
                  { label: t("supporting"), value: false },
                  { label: t("skip"), value: null },
                ].map((o) => (
                  <Button
                    key={o.label}
                    size="sm"
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      void save({
                        would_live_in: { production_id: pendingLive, protagonist: o.value },
                      })
                    }
                  >
                    {o.label}
                  </Button>
                ))}
              </div>
              <Button variant="ghost" size="sm" onClick={() => setPendingLive(null)}>
                {t("back")}
              </Button>
            </div>
          )}
        </Card>
      </div>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </section>
  );
}

function Rankings({ rankings }: { rankings: IdentityRankings }) {
  const t = useTranslations("identity");
  const locale = useLocale();

  return (
    <section aria-labelledby="identity-rankings">
      <h2 id="identity-rankings" className="font-serif text-2xl font-bold text-white">
        {t("rankingsTitle")}
      </h2>
      <p className="mb-4 text-sm text-gray-500">{t("rankingsHint")}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-gray-500">
            {t("rankingCharacters")}
          </h3>
          {rankings.characters.length === 0 ? (
            <p className="text-sm text-gray-500">{t("rankingEmpty")}</p>
          ) : (
            <ol className="space-y-2">
              {rankings.characters.map((r, i) => (
                <li
                  key={`${r.play.id}-${r.character}`}
                  className="flex justify-between gap-2 text-sm text-gray-200"
                >
                  <span>
                    {i + 1}. {r.character}{" "}
                    <span className="text-gray-500">· {playTitle(r.play, locale).text}</span>
                  </span>
                  <span className="shrink-0 text-gray-500">{t("rankingCount", { count: r.count })}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
        <Card>
          <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-gray-500">
            {t("rankingPlays")}
          </h3>
          {rankings.plays.length === 0 ? (
            <p className="text-sm text-gray-500">{t("rankingEmpty")}</p>
          ) : (
            <ol className="space-y-2">
              {rankings.plays.map((r, i) => (
                <li key={r.play.id} className="flex justify-between gap-2 text-sm text-gray-200">
                  <Link href={`/catalogo/${r.play.id}`} className="hover:underline">
                    {i + 1}. {playTitle(r.play, locale).text}
                  </Link>
                  <span className="shrink-0 text-gray-500">{t("rankingCount", { count: r.count })}</span>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>
    </section>
  );
}
