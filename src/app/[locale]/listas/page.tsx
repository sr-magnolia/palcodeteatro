import { setRequestLocale, getTranslations } from "next-intl/server";
import { ListsManager } from "@/components/lists/ListsManager";

export default async function ListsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("lists");

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <ListsManager />
    </div>
  );
}
