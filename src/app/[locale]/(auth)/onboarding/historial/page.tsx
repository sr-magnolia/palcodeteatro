import { setRequestLocale, getTranslations } from "next-intl/server";
import { HistoryStep } from "@/components/onboarding/HistoryStep";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";

/** Onboarding step 3: simplified import of past performances. */
export default async function OnboardingHistorialPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("onboarding");

  return (
    <OnboardingShell step={3} title={t("historyTitle")} description={t("historyDesc")}>
      <HistoryStep />
    </OnboardingShell>
  );
}
