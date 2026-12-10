import { setRequestLocale, getTranslations } from "next-intl/server";
import { CatalogBrowser } from "@/components/catalog/CatalogBrowser";

export default async function CatalogPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("catalog");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-3xl font-bold text-white">{t("title")}</h1>
      <CatalogBrowser />
    </div>
  );
}
