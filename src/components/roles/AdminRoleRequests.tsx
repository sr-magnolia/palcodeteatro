"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import {
  REQUEST_STATUSES,
  type AdminRoleRequestDto,
  type RequestStatus,
} from "@/lib/role-requests";

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "forbidden" }
  | { kind: "error" }
  | { kind: "ready"; requests: AdminRoleRequestDto[] };

export function AdminRoleRequests() {
  const t = useTranslations("roles");
  const tc = useTranslations("common");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [status, setStatus] = useState<RequestStatus>("pending");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState(false);

  const load = useCallback(async (s: RequestStatus) => {
    if (!(await getIdToken())) return setState({ kind: "anonymous" });
    try {
      const res = await authFetch(`/api/admin/role-requests?status=${s}`);
      if (res.status === 401) return setState({ kind: "anonymous" });
      if (res.status === 403) return setState({ kind: "forbidden" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { data: AdminRoleRequestDto[] };
      setState({ kind: "ready", requests: data.data });
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load(status);
  }, [load, status]);

  async function decide(id: number, decision: "approve" | "reject") {
    setBusyId(id);
    setActionError(false);
    try {
      const res = await authFetch("/api/admin/verify-role", {
        method: "POST",
        body: JSON.stringify({ request_id: id, decision }),
      });
      // 409 = already resolved elsewhere; reloading shows the current state.
      if (!res.ok && res.status !== 409) throw new Error(String(res.status));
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

  const statusLabel: Record<RequestStatus, string> = {
    pending: t("statusPending"),
    approved: t("statusApproved"),
    rejected: t("statusRejected"),
  };

  return (
    <div className="space-y-6">
      <label className="flex items-center gap-2 text-sm text-gray-300">
        {t("adminFilter")}
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as RequestStatus)}
          className="h-9 rounded-md border border-palco-border bg-palco-surface-2 px-2 text-sm text-white"
        >
          {REQUEST_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel[s]}
            </option>
          ))}
        </select>
      </label>

      {actionError && (
        <p role="alert" className="text-sm text-red-400">
          {t("actionError")}
        </p>
      )}

      {state.requests.length === 0 ? (
        <p className="text-sm text-gray-400">{t("adminEmpty")}</p>
      ) : (
        <ul className="space-y-3">
          {state.requests.map((r) => (
            <li key={r.id}>
              <Card className="space-y-3">
                <div>
                  <p className="font-medium text-white">
                    {r.role === "actor" ? t("roleActor") : t("roleProducer")}
                  </p>
                  <p className="text-sm text-gray-400">
                    {t("requestedBy")} {r.user.display_name}
                    {r.user.username ? ` (@${r.user.username})` : ""} · {r.user.email}
                  </p>
                  <p className="text-xs text-gray-500">
                    {new Date(r.created_at).toLocaleString()}
                  </p>
                </div>
                {r.message && <p className="whitespace-pre-line text-sm text-gray-300">{r.message}</p>}
                {r.status === "pending" && (
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      loading={busyId === r.id}
                      onClick={() => void decide(r.id, "approve")}
                    >
                      {t("approve")}
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      disabled={busyId === r.id}
                      onClick={() => void decide(r.id, "reject")}
                    >
                      {t("reject")}
                    </Button>
                  </div>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
