"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getIdToken } from "@/lib/client-auth";

export const TOTAL_STEPS = 5;

const STEP_KEYS = [
  "stepLanguage",
  "stepTastes",
  "stepHistory",
  "stepSuggestions",
  "stepProfile",
] as const;

/**
 * Wraps an onboarding step: step progress header plus an auth guard
 * (the steps save data, so the user must be signed in).
 */
export function OnboardingShell({
  step,
  title,
  description,
  children,
}: {
  /** 1-based step number. */
  step: number;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  const t = useTranslations("onboarding");
  const tc = useTranslations("common");
  const [auth, setAuth] = useState<"loading" | "anonymous" | "signed-in">("loading");

  useEffect(() => {
    let cancelled = false;
    void getIdToken().then((token) => {
      if (!cancelled) setAuth(token ? "signed-in" : "anonymous");
    });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="w-full max-w-2xl">
      <nav aria-label={t("stepsLabel")} className="mb-8">
        <p className="mb-2 text-xs uppercase tracking-wide text-gray-500">
          {t("stepOf", { current: step, total: TOTAL_STEPS })}
        </p>
        <ol className="flex gap-2">
          {STEP_KEYS.map((key, i) => (
            <li
              key={key}
              aria-current={i + 1 === step ? "step" : undefined}
              className="flex-1"
            >
              <div
                className={`h-1.5 rounded-full ${i + 1 <= step ? "bg-palco-gold" : "bg-palco-surface-2"}`}
              />
              <span
                className={`mt-1 hidden text-xs sm:block ${i + 1 === step ? "text-white" : "text-gray-500"}`}
              >
                {t(key)}
              </span>
            </li>
          ))}
        </ol>
      </nav>

      <h1 className="font-serif text-3xl font-bold text-palco-gold">{title}</h1>
      {description && <p className="mt-2 text-gray-300">{description}</p>}

      <div className="mt-8">
        {auth === "loading" && <p className="text-gray-400">{tc("loading")}</p>}
        {auth === "anonymous" && (
          <p className="text-gray-400">
            {t("loginRequired")}{" "}
            <Link href="/login" className="text-palco-gold hover:underline">
              {t("login")}
            </Link>
          </p>
        )}
        {auth === "signed-in" && children}
      </div>
    </div>
  );
}
