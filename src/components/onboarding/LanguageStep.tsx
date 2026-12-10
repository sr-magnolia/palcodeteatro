"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { authFetch } from "@/lib/client-auth";

/**
 * Step 1: the chosen language sets both the UI language and the default
 * review language (each can be changed independently later).
 */
export function LanguageStep() {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const [busy, setBusy] = useState<Locale | null>(null);
  const [error, setError] = useState(false);

  async function choose(locale: Locale) {
    setBusy(locale);
    setError(false);
    try {
      const res = await authFetch("/api/users/me/preferences", {
        method: "PUT",
        body: JSON.stringify({ ui_language: locale, review_language: locale }),
      });
      if (!res.ok) throw new Error(String(res.status));
      router.push("/onboarding/gustos", { locale });
    } catch {
      setError(true);
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <Button size="lg" className="w-full" loading={busy === "es"} disabled={busy !== null} onClick={() => choose("es")}>
        🇲🇽 {t("continueInSpanish")}
      </Button>
      <Button
        size="lg"
        variant="secondary"
        className="w-full"
        loading={busy === "en"}
        disabled={busy !== null}
        onClick={() => choose("en")}
      >
        🇺🇸 {t("continueInEnglish")}
      </Button>
      {error && (
        <p role="alert" className="text-sm text-red-400">
          {t("saveError")}
        </p>
      )}
    </div>
  );
}
