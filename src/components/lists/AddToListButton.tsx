"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { ListSummary } from "@/lib/lists";

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "ready"; lists: ListSummary[] };

/** Production-page control: add the production to the wishlist or any own list. */
export function AddToListButton({ productionId }: { productionId: number }) {
  const t = useTranslations("lists");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [selected, setSelected] = useState<number | "">("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await getIdToken())) return !cancelled && setState({ kind: "anonymous" });
      try {
        const res = await authFetch("/api/lists");
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { data: ListSummary[] };
        if (cancelled) return;
        setState({ kind: "ready", lists: data.data });
        setSelected(data.data.find((l) => l.is_wishlist)?.id ?? data.data[0]?.id ?? "");
      } catch {
        if (!cancelled) setState({ kind: "anonymous" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (state.kind === "loading") return null;
  if (state.kind === "anonymous") {
    return (
      <Link href="/login" className="text-sm text-palco-gold hover:underline">
        {t("loginToAdd")}
      </Link>
    );
  }

  async function add() {
    if (selected === "" || state.kind !== "ready") return;
    setBusy(true);
    setError(false);
    setMessage(null);
    try {
      const res = await authFetch(`/api/lists/${selected}/items`, {
        method: "POST",
        body: JSON.stringify({ production_id: productionId }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const list = state.lists.find((l) => l.id === selected);
      setMessage(t("addedTo", { name: list?.is_wishlist ? t("wishlistName") : (list?.name ?? "") }));
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        aria-label={t("chooseList")}
        value={selected}
        onChange={(e) => setSelected(Number(e.target.value))}
        className="h-8 rounded-md border border-palco-border bg-palco-surface-2 px-2 text-xs text-white focus:border-palco-gold/60 focus:outline-none"
      >
        {state.lists.map((l) => (
          <option key={l.id} value={l.id}>
            {l.is_wishlist ? t("wishlistName") : l.name}
          </option>
        ))}
      </select>
      <Button size="sm" variant="secondary" loading={busy} onClick={add}>
        {t("addToList")}
      </Button>
      {message && (
        <span role="status" className="text-xs text-green-400">
          {message}
        </span>
      )}
      {error && (
        <span role="alert" className="text-xs text-red-400">
          {t("saveError")}
        </span>
      )}
    </div>
  );
}
