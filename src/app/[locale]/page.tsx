import { setRequestLocale, getTranslations } from "next-intl/server";

export default async function Home({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);

  const t = await getTranslations("nav");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-palco-dark text-white">
      <h1 className="font-serif text-4xl font-bold text-palco-gold">Palco</h1>
      <p className="mt-4 text-lg text-gray-300">
        Red social para amantes del teatro
      </p>
      <nav className="mt-8 flex gap-6 text-sm text-gray-400">
        <span>{t("catalog")}</span>
        <span>{t("billboard")}</span>
        <span>{t("diary")}</span>
      </nav>
    </main>
  );
}
