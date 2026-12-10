import { setRequestLocale, getTranslations } from "next-intl/server";
import { Passport } from "@/components/passport/Passport";

export default async function PassportPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("passport");

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <p className="mb-8 mt-2 text-gray-400">{t("subtitle")}</p>
      <Passport />
    </div>
  );
}
