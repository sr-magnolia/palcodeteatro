import { setRequestLocale, getTranslations } from "next-intl/server";
import { OnboardingShell } from "@/components/onboarding/OnboardingShell";
import { SuggestionsStep } from "@/components/onboarding/SuggestionsStep";

/** Onboarding step 4: three nearby productions for the wishlist, then the profile (step 5). */
export default async function OnboardingSugerenciasPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("onboarding");

  return (
    <OnboardingShell step={4} title={t("suggestionsTitle")} description={t("suggestionsDesc")}>
      <SuggestionsStep />
    </OnboardingShell>
  );
}
