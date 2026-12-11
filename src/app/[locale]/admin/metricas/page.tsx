import { setRequestLocale, getTranslations } from "next-intl/server";
import { AdminMetrics } from "@/components/admin/AdminMetrics";

export default async function AdminMetricsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("metrics");

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <AdminMetrics />
    </div>
  );
}
