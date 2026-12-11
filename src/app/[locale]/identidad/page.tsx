import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { IdentityGames } from "@/components/identity/IdentityGames";

export default async function IdentityPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("identity");

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <p className="mb-8 mt-2 text-gray-400">{t("subtitle")}</p>
      <Link
        href="/identidad/elimina-una"
        className="mb-8 inline-block text-palco-gold hover:underline"
      >
        {t("killSpareLink")} →
      </Link>
      <Link href="/identidad/pasaporte" className="mb-8 ml-6 inline-block text-palco-gold hover:underline">
        {t("passportLink")} →
      </Link>
      <IdentityGames />
    </div>
  );
}
