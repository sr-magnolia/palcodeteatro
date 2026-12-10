"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { Link, useRouter } from "@/i18n/navigation";
import { pickText, type Region } from "@/lib/catalog";
import { authFetch } from "@/lib/client-auth";
import type { ListDetail } from "@/lib/lists";

type State =
  | { kind: "loading" }
  | { kind: "notFound" }
  | { kind: "error" }
  | { kind: "ready"; list: ListDetail };

const REGION_OPTIONS: (Region | "all")[] = ["all", "mx", "us", "intl"];

export function ListView({ listId }: { listId: number }) {
  const t = useTranslations("lists");
  const tc = useTranslations("common");
  const tr = useTranslations("regions");
  const locale = useLocale();
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [saveError, setSaveError] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await authFetch(`/api/lists/${listId}`);
      if (res.status === 404 || res.status === 400) return setState({ kind: "notFound" });
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "ready", list: (await res.json()) as ListDetail });
    } catch {
      setState({ kind: "error" });
    }
  }, [listId]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Runs a mutating request, then reloads the list. */
  async function mutate(input: string, init: RequestInit): Promise<boolean> {
    setBusy(true);
    setSaveError(false);
    try {
      const res = await authFetch(input, init);
      if (!res.ok) throw new Error(String(res.status));
      return true;
    } catch {
      setSaveError(true);
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (state.kind === "loading") return <p className="text-gray-400">{tc("loading")}</p>;
  if (state.kind === "notFound") return <p className="text-gray-400">{t("notFound")}</p>;
  if (state.kind === "error") {
    return (
      <p role="alert" className="text-red-400">
        {t("loadError")}
      </p>
    );
  }

  const { list } = state;
  const title = list.is_wishlist ? t("wishlistName") : list.name;
  const activeRegion: Region | "all" = list.region_filter ?? "all";

  async function setRegion(region: Region | "all") {
    const ok = await mutate(`/api/lists/${listId}`, {
      method: "PUT",
      body: JSON.stringify({ region_filter: region === "all" ? null : region }),
    });
    if (ok) await load();
  }

  async function rename(e: FormEvent) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const ok = await mutate(`/api/lists/${listId}`, {
      method: "PUT",
      body: JSON.stringify({ name: trimmed }),
    });
    if (ok) {
      setEditing(false);
      await load();
    }
  }

  async function removeItem(productionId: number) {
    const ok = await mutate(`/api/lists/${listId}/items/${productionId}`, { method: "DELETE" });
    if (ok) await load();
  }

  async function deleteList() {
    if (!window.confirm(t("confirmDelete"))) return;
    const ok = await mutate(`/api/lists/${listId}`, { method: "DELETE" });
    if (ok) router.push("/listas");
  }

  return (
    <div>
      {list.is_owner && (
        <Link href="/listas" className="text-sm text-palco-gold hover:underline">
          {t("back")}
        </Link>
      )}

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          {editing ? (
            <form onSubmit={rename} className="flex items-center gap-2">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={100}
                aria-label={t("rename")}
                className="h-10 rounded-md border border-palco-border bg-palco-surface-2 px-3 text-white focus:border-palco-gold/60 focus:outline-none"
              />
              <Button type="submit" size="sm" loading={busy} disabled={!name.trim()}>
                {tc("save")}
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>
                {tc("cancel")}
              </Button>
            </form>
          ) : (
            <h1 className="flex flex-wrap items-center gap-3 font-serif text-4xl font-bold text-white">
              {title}
              {list.is_wishlist && <Badge variant="outline">{t("wishlistBadge")}</Badge>}
            </h1>
          )}
          <p className="mt-2 text-sm text-gray-500">
            {list.owner.username ? (
              <Link href={`/perfil/${list.owner.username}`} className="hover:text-palco-gold">
                {t("by", { name: list.owner.display_name })}
              </Link>
            ) : (
              t("by", { name: list.owner.display_name })
            )}
            {" · "}
            {t("itemsCount", { count: list.item_count })}
          </p>
        </div>
        {list.is_owner && !editing && !list.is_wishlist && (
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setName(list.name);
                setEditing(true);
              }}
            >
              {t("rename")}
            </Button>
            <Button size="sm" variant="destructive" loading={busy} onClick={deleteList}>
              {t("deleteList")}
            </Button>
          </div>
        )}
      </header>

      {saveError && (
        <p role="alert" className="mt-3 text-sm text-red-400">
          {t("saveError")}
        </p>
      )}

      <div
        role="group"
        aria-label={t("regionLabel")}
        className="mt-6 flex flex-wrap items-center gap-2"
      >
        {REGION_OPTIONS.map((r) => {
          const selected = r === activeRegion;
          return list.is_owner ? (
            <Button
              key={r}
              size="sm"
              variant={selected ? "primary" : "secondary"}
              aria-pressed={selected}
              disabled={busy}
              onClick={() => void setRegion(r)}
            >
              {r === "all" ? t("regionAll") : tr(r)}
            </Button>
          ) : (
            selected && (
              <Badge key={r} variant="outline">
                {r === "all" ? t("regionAll") : tr(r)}
              </Badge>
            )
          );
        })}
      </div>

      {list.items.length === 0 ? (
        <p className="mt-6 text-sm text-gray-400">
          {list.item_count === 0 ? t("noItems") : t("noItemsRegion")}
        </p>
      ) : (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {list.items.map((p) => (
            <li key={p.id}>
              <Card className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/producciones/${p.id}`}
                    className="font-medium text-white hover:text-palco-gold"
                  >
                    {pickText(p.title_es, p.title_en, locale).text ?? ""}
                  </Link>
                  <p className="mt-1 flex items-center gap-2 text-sm text-gray-500">
                    <RegionTag region={p.region} compact />
                    {p.city}, {p.country}
                  </p>
                </div>
                {list.is_owner && (
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => void removeItem(p.id)}
                  >
                    {t("remove")}
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
