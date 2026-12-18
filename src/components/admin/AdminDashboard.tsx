"use client";
import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Card } from "@/components/ui/Card";
import { Link } from "@/i18n/navigation";
import { authFetch, getIdToken } from "@/lib/client-auth";

type Access = "loading" | "anonymous" | "forbidden" | "ok";

const OPTIONS = [
  { key: "dailyQuestions", href: "/perfil/preguntas-del-dia" },
  { key: "companies", href: "/admin/catalogo?entity=companies" },
  { key: "theaters", href: "/admin/catalogo?entity=theaters" },
  { key: "catalog", href: "/admin/catalogo" },
  { key: "roles", href: "/admin/usuarios" },
  { key: "moderation", href: "/admin/moderacion" },
  { key: "metrics", href: "/admin/metricas" },
] as const;

/** Admin-only landing page listing every admin tool. */
export function AdminDashboard() {
  const t = useTranslations("adminDashboard");
  const [access, setAccess] = useState<Access>("loading");

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        if (!(await getIdToken())) return void (!cancelled && setAccess("anonymous"));
        const res = await authFetch("/api/users/me");
        if (res.status === 401) return void (!cancelled && setAccess("anonymous"));
        const me = res.ok ? ((await res.json()) as { is_admin?: boolean }) : null;
        if (!cancelled) setAccess(me?.is_admin === true ? "ok" : "forbidden");
      } catch {
        if (!cancelled) setAccess("forbidden");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (access === "loading") return <p className="text-gray-400">{t("loading")}</p>;
  if (access === "anonymous") return <p className="text-gray-400">{t("loginRequired")}</p>;
  if (access === "forbidden") return <p className="text-gray-400">{t("noAccess")}</p>;

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {OPTIONS.map(({ key, href }) => (
        <Link key={key} href={href} className="block">
          <Card className="h-full transition hover:border-palco-gold">
            <h2 className="font-serif text-xl font-semibold text-white">{t(`${key}.title`)}</h2>
            <p className="mt-1 text-sm text-gray-400">{t(`${key}.description`)}</p>
          </Card>
        </Link>
      ))}
    </div>
  );
}
