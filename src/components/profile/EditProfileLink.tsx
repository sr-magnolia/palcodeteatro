"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { authFetch } from "@/lib/client-auth";

/** Shows the "Edit profile" link only when the signed-in user owns this profile. */
export function EditProfileLink({ username }: { username: string }) {
  const t = useTranslations("editProfile");
  const [isOwner, setIsOwner] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await authFetch("/api/users/me");
        if (!res.ok) return;
        const me = (await res.json()) as { username?: string | null };
        if (!cancelled) setIsOwner(me.username === username);
      } catch {
        // No session or network error: render nothing.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  if (!isOwner) return null;

  return (
    <Link href="/perfil/ajustes" className="text-sm text-palco-gold hover:underline">
      {t("link")}
    </Link>
  );
}
