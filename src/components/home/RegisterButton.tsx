"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { getIdToken } from "@/lib/client-auth";

/** Home hero "register" button. Only shown to visitors without a session. */
export function RegisterButton() {
  const t = useTranslations("nav");
  // null until the session check finishes, so signed-in users never see a flash of the button.
  const [anonymous, setAnonymous] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      const token = await getIdToken();
      if (!cancelled) setAnonymous(!token);
    }
    void check();
    // Login and registro dispatch this after a successful sign-in.
    const onAuthChanged = () => void check();
    window.addEventListener("palco:auth-changed", onAuthChanged);
    return () => {
      cancelled = true;
      window.removeEventListener("palco:auth-changed", onAuthChanged);
    };
  }, []);

  if (!anonymous) return null;
  return (
    <Link
      href="/registro"
      className="inline-flex h-12 items-center rounded-md bg-palco-gold px-8 text-sm font-semibold text-palco-dark transition-opacity hover:opacity-90"
    >
      {t("register")}
    </Link>
  );
}
