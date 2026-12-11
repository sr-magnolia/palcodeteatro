import { setRequestLocale, getTranslations } from "next-intl/server";
import { AdminRoleRequests } from "@/components/roles/AdminRoleRequests";

export default async function AdminUsersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("roles");

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("adminTitle")}</h1>
      <AdminRoleRequests />
    </div>
  );
}
