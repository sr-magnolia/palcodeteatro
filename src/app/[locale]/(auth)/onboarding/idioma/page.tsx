import { setRequestLocale, getTranslations } from "next-intl/server";
import { LanguageStep } from "@/components/onboarding/LanguageStep";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";

/** Onboarding step 1: language selection (UI + default review language). */
export default async function OnboardingIdiomaPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("onboarding");

  return (
    <OnboardingShell step={1} title={t("chooseLanguage")} description={t("chooseLanguageDesc")}>
      <LanguageStep />
    </OnboardingShell>
  );
}
