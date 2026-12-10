"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { ListSummary } from "@/lib/lists";

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "error" }
  | { kind: "ready"; lists: ListSummary[] };

export function ListsManager() {
  const t = useTranslations("lists");
  const tc = useTranslations("common");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const load = useCallback(async () => {
    if (!(await getIdToken())) return setState({ kind: "anonymous" });
    try {
      const res = await authFetch("/api/lists");
      if (res.status === 401) return setState({ kind: "anonymous" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { data: ListSummary[] };
      setState({ kind: "ready", lists: data.data });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    setBusy(true);
    setSaveError(false);
    try {
      const res = await authFetch("/api/lists", {
        method: "POST",
        body: JSON.stringify({ name: trimmed }),
      });
      if (!res.ok) throw new Error(String(res.status));
      setName("");
      await load();
    } catch {
      setSaveError(true);
    } finally {
      setBusy(false);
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

  const custom = state.lists.filter((l) => !l.is_wishlist);

  return (
    <div className="space-y-8">
      <form onSubmit={create} className="flex flex-wrap items-center gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={100}
          placeholder={t("namePlaceholder")}
          aria-label={t("newList")}
          className="h-10 min-w-0 flex-1 rounded-md border border-palco-border bg-palco-surface-2 px-3 text-sm text-white placeholder-gray-500 focus:border-palco-gold/60 focus:outline-none"
        />
        <Button type="submit" loading={busy} disabled={!name.trim()}>
          {busy ? t("creating") : t("create")}
        </Button>
      </form>
      {saveError && (
        <p role="alert" className="text-sm text-red-400">
          {t("saveError")}
        </p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {state.lists
          .filter((l) => l.is_wishlist)
          .map((l) => (
            <li key={l.id}>
              <ListCard list={l} title={t("wishlistName")} wishlistLabel={t("wishlistBadge")} />
            </li>
          ))}
        {custom.map((l) => (
          <li key={l.id}>
            <ListCard list={l} title={l.name} />
          </li>
        ))}
      </ul>
      {custom.length === 0 && <p className="text-sm text-gray-400">{t("empty")}</p>}
    </div>
  );
}

function ListCard({
  list,
  title,
  wishlistLabel,
}: {
  list: ListSummary;
  title: string;
  wishlistLabel?: string;
}) {
  const t = useTranslations("lists");
  return (
    <Link href={`/listas/${list.id}`} className="block">
      <Card className="transition-colors hover:border-palco-gold/50">
        <div className="flex items-center gap-2">
          <p className="font-medium text-white">{title}</p>
          {wishlistLabel && <Badge variant="outline">{wishlistLabel}</Badge>}
        </div>
        <p className="text-sm text-gray-500">{t("itemsCount", { count: list.item_count })}</p>
      </Card>
    </Link>
  );
}
