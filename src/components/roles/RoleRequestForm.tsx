"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";
import { fetchAuthSession } from "aws-amplify/auth";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";
import { REQUESTABLE_ROLES, type RequestableRole, type RoleRequestDto } from "@/lib/role-requests";

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "error" }
  | { kind: "ready"; requests: RoleRequestDto[] };

export function RoleRequestForm() {
  const t = useTranslations("roles");
  const tc = useTranslations("common");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [role, setRole] = useState<RequestableRole>("actor");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<"submitted" | "duplicate" | "error" | null>(null);

  const load = useCallback(async () => {
    if (!(await getIdToken())) return setState({ kind: "anonymous" });
    try {
      const res = await authFetch("/api/role-requests");
      if (res.status === 401) return setState({ kind: "anonymous" });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { data: RoleRequestDto[] };
      setState({ kind: "ready", requests: data.data });
      // An approved role lives in the Cognito group claim of the ID token:
      // force a refresh so the new role works without signing out and in again.
      if (data.data.some((r) => r.status === "approved")) {
        await fetchAuthSession({ forceRefresh: true });
      }
    } catch {
      setState({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      const res = await authFetch("/api/role-requests", {
        method: "POST",
        body: JSON.stringify({ role, ...(message.trim() ? { message: message.trim() } : {}) }),
      });
      if (res.status === 409) return setFeedback("duplicate");
      if (!res.ok) throw new Error(String(res.status));
      setMessage("");
      setFeedback("submitted");
      await load();
    } catch {
      setFeedback("error");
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

  const roleLabel = (r: RequestableRole) => (r === "actor" ? t("roleActor") : t("roleProducer"));
  const statusLabel = {
    pending: t("statusPending"),
    approved: t("statusApproved"),
    rejected: t("statusRejected"),
  } as const;

  return (
    <div className="space-y-8">
      <section>
        <h2 className="mb-1 font-serif text-2xl font-semibold text-white">
          {t("roleSectionTitle")}
        </h2>
        <p className="mb-4 text-sm text-gray-400">{t("roleSectionIntro")}</p>

        <form onSubmit={submit} className="space-y-4">
          <fieldset>
            <legend className="mb-2 text-sm text-gray-300">{t("roleLabel")}</legend>
            <div className="flex flex-wrap gap-4">
              {REQUESTABLE_ROLES.map((r) => (
                <label key={r} className="flex items-center gap-2 text-sm text-white">
                  <input
                    type="radio"
                    name="role"
                    value={r}
                    checked={role === r}
                    onChange={() => setRole(r)}
                  />
                  {roleLabel(r)}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="block text-sm text-gray-300">
            {t("messageLabel")}
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder={t("messagePlaceholder")}
              className="mt-1 w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white placeholder-gray-500 focus:border-palco-gold/60 focus:outline-none"
            />
          </label>

          <Button type="submit" loading={busy}>
            {busy ? t("submitting") : t("submit")}
          </Button>
          {feedback === "submitted" && (
            <p role="status" className="text-sm text-green-400">
              {t("submitted")}
            </p>
          )}
          {feedback === "duplicate" && (
            <p role="alert" className="text-sm text-amber-400">
              {t("alreadyRequested")}
            </p>
          )}
          {feedback === "error" && (
            <p role="alert" className="text-sm text-red-400">
              {t("submitError")}
            </p>
          )}
        </form>
      </section>

      <section>
        <h2 className="mb-3 font-serif text-xl font-semibold text-white">{t("yourRequests")}</h2>
        {state.requests.length === 0 ? (
          <p className="text-sm text-gray-400">{t("noRequests")}</p>
        ) : (
          <ul className="space-y-2">
            {state.requests.map((r) => (
              <li key={r.id}>
                <Card className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-medium text-white">{roleLabel(r.role)}</p>
                    <p className="text-xs text-gray-500">
                      {new Date(r.created_at).toLocaleDateString()}
                    </p>
                    {r.status === "approved" && (
                      <p className="text-xs text-green-400">{t("approvedNotice")}</p>
                    )}
                  </div>
                  <Badge variant="outline">{statusLabel[r.status]}</Badge>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
