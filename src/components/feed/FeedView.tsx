"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { VoteButtons } from "@/components/reviews/VoteButtons";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { playTitle } from "@/lib/catalog";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { FeedItem, FeedPage } from "@/lib/feed";
import { formatDate } from "@/lib/format";

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "error" }
  | { kind: "ready"; items: FeedItem[]; next: string | null; loadingMore: boolean };

const PAGE_SIZE = 20;

export function FeedView() {
  const t = useTranslations("feed");
  const tc = useTranslations("common");
  const locale = useLocale();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [moreError, setMoreError] = useState(false);

  const fetchPage = useCallback(async (before: string | null): Promise<FeedPage | "anonymous"> => {
    if (!(await getIdToken())) return "anonymous";
    const qs = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (before) qs.set("before", before);
    const res = await authFetch(`/api/feed?${qs}`);
    if (res.status === 401) return "anonymous";
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as FeedPage;
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchPage(null)
      .then((page) => {
        if (cancelled) return;
        if (page === "anonymous") return setState({ kind: "anonymous" });
        setState({ kind: "ready", items: page.data, next: page.next_before, loadingMore: false });
      })
      .catch(() => {
        if (!cancelled) setState({ kind: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPage]);

  async function loadMore() {
    if (state.kind !== "ready" || !state.next) return;
    setMoreError(false);
    setState({ ...state, loadingMore: true });
    try {
      const page = await fetchPage(state.next);
      if (page === "anonymous") return setState({ kind: "anonymous" });
      setState({
        kind: "ready",
        items: [...state.items, ...page.data],
        next: page.next_before,
        loadingMore: false,
      });
    } catch {
      setMoreError(true);
      setState({ ...state, loadingMore: false });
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
  if (state.kind === "error") {
    return (
      <p role="alert" className="text-red-400">
        {t("loadError")}
      </p>
    );
  }
  if (state.items.length === 0) return <p className="text-gray-400">{t("empty")}</p>;

  return (
    <div className="space-y-4">
      <ul className="space-y-3">
        {state.items.map((item) => (
          <li key={item.id}>
            <FeedCard item={item} locale={locale} />
          </li>
        ))}
      </ul>
      {moreError && (
        <p role="alert" className="text-sm text-red-400">
          {t("loadError")}
        </p>
      )}
      {state.next && (
        <Button variant="secondary" onClick={() => void loadMore()} loading={state.loadingMore}>
          {t("loadMore")}
        </Button>
      )}
    </div>
  );
}

function FeedCard({ item, locale }: { item: FeedItem; locale: string }) {
  const t = useTranslations("feed");
  const name = item.actor.display_name;
  const who = item.actor.username ? (
    <Link href={`/perfil/${item.actor.username}`} className="font-medium text-white hover:underline">
      {name}
    </Link>
  ) : (
    <span className="font-medium text-white">{name}</span>
  );

  let action: React.ReactNode;
  let body: React.ReactNode = null;

  if (item.type === "list") {
    action = t("createdList");
    body = (
      <Link href={`/listas/${item.list_id}`} className="text-palco-gold hover:underline">
        {item.name}
      </Link>
    );
  } else {
    const title = playTitle(item.production, locale).text ?? "";
    const production = (
      <Link
        href={`/producciones/${item.production.id}`}
        className="text-palco-gold hover:underline"
      >
        {title}
      </Link>
    );
    if (item.type === "diary") {
      action = t("sawShow", { date: formatDate(item.seen_at, locale) });
      body = production;
    } else {
      action = t("reviewed");
      body = (
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {production}
            {item.overall_score !== null && (
              <span className="text-sm text-gray-300">★ {item.overall_score}</span>
            )}
          </div>
          {item.has_spoiler ? (
            <p className="text-sm italic text-gray-500">{t("spoiler")}</p>
          ) : (
            item.excerpt && <p className="text-sm text-gray-300">{item.excerpt}</p>
          )}
          <VoteButtons review={{ ...item, id: item.review_id }} />
        </div>
      );
    }
  }

  return (
    <Card>
      <p className="text-sm text-gray-400">
        {who} {action}
      </p>
      <div className="mt-1">{body}</div>
      <p className="mt-2 text-xs text-gray-500">{formatDate(item.created_at, locale)}</p>
    </Card>
  );
}
