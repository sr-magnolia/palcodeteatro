import { setRequestLocale, getTranslations } from "next-intl/server";
import { TravelView } from "@/components/travel/TravelView";

export default async function TravelPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("travel");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-3xl font-bold text-white">{t("title")}</h1>
      <p className="mb-8 mt-2 text-gray-400">{t("subtitle")}</p>
      <TravelView />
    </div>
  );
}
