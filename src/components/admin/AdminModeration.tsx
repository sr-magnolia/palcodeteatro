"use client";
import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import type { ModerationAction, ReportedReviewDto } from "@/lib/moderation";

type Status = "open" | "resolved";
type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "error" }
  | { kind: "ready"; reviews: ReportedReviewDto[] };

export function AdminModeration() {
  const t = useTranslations("moderation");
  const tc = useTranslations("common");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [status, setStatus] = useState<Status>("open");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState(false);

  const load = useCallback(async (s: Status) => {
    if (!(await getIdToken())) return setState({ kind: "anonymous" });
    try {
      const res = await authFetch(`/api/admin/moderate?status=${s}`);
      if (res.status === 401) return setState({ kind: "anonymous" });
      if (res.status === 403) return setState({ kind: "forbidden" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { data: ReportedReviewDto[] };
      setState({ kind: "ready", reviews: data.data });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load(status);
  }, [load, status]);

  async function act(id: number, action: ModerationAction) {
    if (action === "delete" && !window.confirm(t("confirmDelete"))) return;
    setBusyId(id);
    setActionError(false);
    try {
      const res = await authFetch("/api/admin/moderate", {
        method: "POST",
        body: JSON.stringify({ review_id: id, action }),
      });
      // 404 = already deleted elsewhere; reloading shows the current state.
      if (!res.ok && res.status !== 404) throw new Error(String(res.status));
      await load(status);
    } catch {
      setActionError(true);
    } finally {
      setBusyId(null);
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

  return (
    <div className="space-y-6">
      <label className="flex items-center gap-2 text-sm text-gray-300">
        {t("filter")}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as Status)}
          className="h-9 rounded-md border border-palco-border bg-palco-surface-2 px-2 text-sm text-white"
        >
          <option value="open">{t("statusOpen")}</option>
          <option value="resolved">{t("statusResolved")}</option>
        </select>
      </label>
      {actionError && (
        <p role="alert" className="text-sm text-red-400">
          {t("actionError")}
        </p>
      )}
      {state.reviews.length === 0 ? (
        <p className="text-sm text-gray-400">{t("empty")}</p>
      ) : (
        <ul className="space-y-3">
          {state.reviews.map((r) => {
            const busy = busyId === r.id;
            return (
              <li key={r.id}>
                <Card className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-white">{r.production_title}</p>
                    <Badge variant="outline">{r.review_language.toUpperCase()}</Badge>
                    {r.has_spoiler && <Badge variant="warning">{t("spoiler")}</Badge>}
                    {r.is_hidden && <Badge variant="outline">{t("hidden")}</Badge>}
                    <span className="ml-auto text-xs text-gray-500">
                      {t("reports", { count: r.report_count })}
                    </span>
                  </div>
                  {r.review_text && (
                    <p className="whitespace-pre-line text-sm text-gray-300">{r.review_text}</p>
                  )}
                  {r.reasons.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5 text-xs text-gray-400">
                      {r.reasons.map((reason, i) => (
                        <li key={i}>{reason}</li>
                      ))}
                    </ul>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {r.is_hidden ? (
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => void act(r.id, "unhide")}>
                        {t("unhide")}
                      </Button>
                    ) : (
                      <Button size="sm" loading={busy} onClick={() => void act(r.id, "hide")}>
                        {t("hide")}
                      </Button>
                    )}
                    {!r.has_spoiler && (
                      <Button size="sm" variant="secondary" disabled={busy} onClick={() => void act(r.id, "spoiler")}>
                        {t("markSpoiler")}
                      </Button>
                    )}
                    {status === "open" && (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => void act(r.id, "dismiss")}>
                        {t("dismiss")}
                      </Button>
                    )}
                    <Button size="sm" variant="destructive" disabled={busy} onClick={() => void act(r.id, "delete")}>
                      {t("delete")}
                    </Button>
                  </div>
                </Card>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
