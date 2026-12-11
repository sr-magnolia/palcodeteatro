import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { ProducerDashboard } from "@/components/producer/ProducerDashboard";

export default async function ProducerDashboardPage({
  params,
}: {
  params: Promise<{ locale: string; productionId: string }>;
}) {
  const { locale, productionId } = await params;
  setRequestLocale(locale);
  if (!/^\d{1,9}$/.test(productionId) || Number(productionId) < 1) notFound();
  const t = await getTranslations("producerDashboard");

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <ProducerDashboard productionId={Number(productionId)} />
    </div>
  );
}
