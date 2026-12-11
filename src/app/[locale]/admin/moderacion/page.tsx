import { setRequestLocale, getTranslations } from "next-intl/server";
import { AdminModeration } from "@/components/admin/AdminModeration";

export default async function AdminModerationPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("moderation");

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <AdminModeration />
    </div>
  );
}
