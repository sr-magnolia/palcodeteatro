import { setRequestLocale, getTranslations } from "next-intl/server";
import { FeedView } from "@/components/feed/FeedView";

export default async function FeedPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("feed");

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <FeedView />
    </div>
  );
}
