"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { authFetch, getIdToken } from "@/lib/client-auth";

/**
 * Follow / unfollow a company. Hidden for anonymous visitors. `name` labels the
 * button when a page shows several companies (co-productions).
 */
export function FollowCompanyButton({ companyId, name }: { companyId: number; name?: string }) {
  const t = useTranslations("season");
  const [following, setFollowing] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const endpoint = `/api/companies/${companyId}/follow`;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      if (!(await getIdToken())) return;
      try {
        const res = await authFetch(endpoint);
        if (!res.ok) return;
        const data = (await res.json()) as { following: boolean };
        if (!cancelled) setFollowing(data.following);
      } catch {
        /* stay hidden */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [endpoint]);

  async function toggle() {
    if (following === null) return;
    setBusy(true);
    setError(false);
    try {
      const res = await authFetch(endpoint, { method: following ? "DELETE" : "POST" });
      if (!res.ok) throw new Error(String(res.status));
      setFollowing(((await res.json()) as { following: boolean }).following);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (following === null) return null;
  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant={following ? "secondary" : "primary"} size="sm" loading={busy} onClick={toggle}>
        {following ? t("unfollow") : t("follow")}
        {name ? ` · ${name}` : ""}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-red-400">
          {t("followError")}
        </p>
      )}
    </div>
  );
}
