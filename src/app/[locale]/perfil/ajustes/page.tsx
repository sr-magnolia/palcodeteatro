import { setRequestLocale, getTranslations } from "next-intl/server";
import { EditProfileForm } from "@/components/profile/EditProfileForm";
import { RoleRequestForm } from "@/components/roles/RoleRequestForm";

export default async function SettingsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("roles");

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="mb-8 font-serif text-4xl font-bold text-white">{t("settingsTitle")}</h1>
      <EditProfileForm />
      <RoleRequestForm />
    </div>
  );
}
