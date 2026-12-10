import { setRequestLocale, getTranslations } from "next-intl/server";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { TastesStep } from "@/components/onboarding/TastesStep";

/** Onboarding step 2: favourite genres and main region. */
export default async function OnboardingGustosPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("onboarding");

  return (
    <OnboardingShell step={2} title={t("tastesTitle")} description={t("tastesDesc")}>
      <TastesStep />
    </OnboardingShell>
  );
}
