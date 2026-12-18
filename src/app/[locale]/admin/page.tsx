import { setRequestLocale, getTranslations } from "next-intl/server";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export default async function AdminDashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("adminDashboard");
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <AdminDashboard />
    </div>
  );
}
