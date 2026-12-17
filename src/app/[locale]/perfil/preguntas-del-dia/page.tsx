import { setRequestLocale, getTranslations } from "next-intl/server";
import { AdminDailyQuestions } from "@/components/profile/AdminDailyQuestions";

/** Daily-question pool. The API only serves admins and verified producers. */
export default async function DailyQuestionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("adminDailyQuestion");

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("title")}</h1>
      <AdminDailyQuestions />
    </div>
  );
}
