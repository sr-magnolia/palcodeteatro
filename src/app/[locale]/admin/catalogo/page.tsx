import { setRequestLocale, getTranslations } from "next-intl/server";
import { AdminCatalog } from "@/components/admin/AdminCatalog";

export default async function AdminCatalogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("adminCatalog");

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <AdminCatalog />
    </div>
  );
}
