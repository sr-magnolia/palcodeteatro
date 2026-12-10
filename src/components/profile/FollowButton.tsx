"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { fetchAuthSession } from "aws-amplify/auth";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Link } from "@/i18n/navigation";

type State =
  | { kind: "loading" }
  | { kind: "anonymous" }
  | { kind: "self" }
  | { kind: "ready"; following: boolean };

async function getToken(): Promise<string | null> {
  try {
    const session = await fetchAuthSession();
    return session.tokens?.idToken?.toString() ?? null;
  } catch {
    return null;
  }
}

export function FollowButton({ username }: { username: string }) {
  const t = useTranslations("profile");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const endpoint = `/api/users/${encodeURIComponent(username)}/follow`;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const token = await getToken();
      if (!token) return !cancelled && setState({ kind: "anonymous" });
      try {
        const res = await fetch(endpoint, { headers: { Authorization: `Bearer ${token}` } });
        if (!res.ok) throw new Error(String(res.status));
        const data = (await res.json()) as { is_self: boolean; following: boolean };
        if (!cancelled) {
          setState(data.is_self ? { kind: "self" } : { kind: "ready", following: data.following });
        }
      } catch {
        if (!cancelled) setState({ kind: "anonymous" });
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  async function toggle() {
    if (state.kind !== "ready") return;
    setBusy(true);
    setError(false);
    try {
      const token = await getToken();
      if (!token) throw new Error("auth");
      const res = await fetch(endpoint, {
        method: state.following ? "DELETE" : "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error(String(res.status));
      const data = (await res.json()) as { following: boolean };
      setState({ kind: "ready", following: data.following });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (state.kind === "loading") return null;
  if (state.kind === "self") return <Badge variant="outline">{t("ownProfile")}</Badge>;
  if (state.kind === "anonymous") {
    return (
      <Link href="/login" className="text-sm text-palco-gold hover:underline">
        {t("followLogin")}
      </Link>
    );
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <Button
        variant={state.following ? "secondary" : "primary"}
        size="sm"
        loading={busy}
        onClick={toggle}
      >
        {state.following ? t("unfollowButton") : t("followButton")}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {t("followError")}
        </p>
      )}
    </div>
  );
}
