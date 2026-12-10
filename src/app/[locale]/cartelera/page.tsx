import { setRequestLocale, getTranslations } from "next-intl/server";
import { RegionTabs } from "@/components/catalog/RegionTabs";

export default async function BillboardPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("billboard");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-3xl font-bold text-white">{t("title")}</h1>
      <p className="mb-8 mt-2 text-gray-400">{t("subtitle")}</p>
      <RegionTabs />
    </div>
  );
}
