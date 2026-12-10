"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { playTitle } from "@/lib/catalog";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { ProductionRef } from "@/lib/identity";
import type { KillSparePayload, KillSpareRound, KillSpareRow, KillSpareTables } from "@/lib/kill-spare";

type State =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "ready"; data: KillSparePayload; signedIn: boolean };

export function KillSpareGame() {
  const t = useTranslations("killSpare");
  const tc = useTranslations("common");
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    try {
      const signedIn = !!(await getIdToken());
      const res = await authFetch("/api/games/kill-spare");
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "ready", data: (await res.json()) as KillSparePayload, signedIn });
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
  const setTables = (tables: KillSpareTables) =>
    setState({ kind: "ready", data: { ...data, tables }, signedIn });

  return (
    <div className="space-y-10">
      {!signedIn || data.seen_count === null ? (
        <p className="text-gray-400">
          {t("loginRequired")}{" "}
          <Link href="/login" className="text-palco-gold hover:underline">
            {t("login")}
          </Link>
        </p>
      ) : data.seen_count < data.min_seen ? (
        <p className="text-gray-400">
          {t("notEnough", { min: data.min_seen, seen: data.seen_count })}
        </p>
      ) : (
        <Round onVoted={setTables} />
      )}
      <Tables tables={data.tables} />
    </div>
  );
}

function Round({ onVoted }: { onVoted: (tables: KillSpareTables) => void }) {
  const t = useTranslations("killSpare");
  const locale = useLocale();
  const [round, setRound] = useState<KillSpareRound | null>(null);
  const [kill, setKill] = useState<number | null>(null);
  const [voted, setVoted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const title = (p: ProductionRef) => playTitle(p.play, locale).text ?? "";

  async function start() {
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch("/api/games/kill-spare", { method: "POST" });
      if (!res.ok) throw new Error(t("startError"));
      const body = (await res.json()) as { round: KillSpareRound };
      setRound(body.round);
      setKill(null);
      setVoted(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("startError"));
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!round || kill === null) return;
    setBusy(true);
    setError(null);
    try {
      const res = await authFetch(`/api/games/kill-spare/${round.id}/vote`, {
        method: "POST",
        body: JSON.stringify({
          kill,
          spare: round.productions.map((p) => p.id).filter((id) => id !== kill),
        }),
      });
      if (res.status === 409) throw new Error(t("alreadyVoted"));
      if (!res.ok) throw new Error(t("voteError"));
      const body = (await res.json()) as { tables: KillSpareTables };
      setVoted(true);
      onVoted(body.tables);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("voteError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4">
      {round && !voted && (
        <>
          <p className="text-gray-300">{t("instructions")}</p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {round.productions.map((p) => (
              <Card key={p.id}>
                <h2 className="font-serif text-lg font-semibold text-white">{title(p)}</h2>
                <p className="mt-1 text-xs text-gray-500">
                  {p.city}, {p.country}
                </p>
                <Button
                  className="mt-3"
                  size="sm"
                  variant={kill === p.id ? "primary" : "secondary"}
                  aria-pressed={kill === p.id}
                  disabled={busy}
                  onClick={() => setKill(p.id)}
                >
                  {t("kill")}
                </Button>
              </Card>
            ))}
          </div>
          <Button disabled={busy || kill === null} onClick={() => void submit()}>
            {t("confirm")}
          </Button>
        </>
      )}
      {voted && <p className="text-palco-gold">{t("voted")}</p>}
      {(!round || voted) && (
        <Button disabled={busy} onClick={() => void start()}>
          {busy ? t("starting") : voted ? t("playAgain") : t("play")}
        </Button>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {error}
        </p>
      )}
    </section>
  );
}

function Tables({ tables }: { tables: KillSpareTables }) {
  const t = useTranslations("killSpare");
  const locale = useLocale();

  const list = (rows: KillSpareRow[]) =>
    rows.length === 0 ? (
      <p className="text-sm text-gray-500">{t("empty")}</p>
    ) : (
      <ol className="space-y-2">
        {rows.map((r, i) => (
          <li key={r.production.id} className="flex justify-between gap-2 text-sm text-gray-200">
            <Link href={`/catalogo/${r.production.play.id}`} className="hover:underline">
              {i + 1}. {playTitle(r.production.play, locale).text}{" "}
              <span className="text-gray-500">
                · {r.production.city}, {r.production.country}
              </span>
            </Link>
            <span className="shrink-0 text-gray-500">{t("count", { count: r.count })}</span>
          </li>
        ))}
      </ol>
    );

  return (
    <section aria-labelledby="kill-spare-tables">
      <h2 id="kill-spare-tables" className="mb-4 font-serif text-2xl font-bold text-white">
        {t("tablesTitle")}
      </h2>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-gray-500">
            {t("mostKilled")}
          </h3>
          {list(tables.most_killed)}
        </Card>
        <Card>
          <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-gray-500">
            {t("mostSpared")}
          </h3>
          {list(tables.most_spared)}
        </Card>
      </div>
    </section>
  );
}
