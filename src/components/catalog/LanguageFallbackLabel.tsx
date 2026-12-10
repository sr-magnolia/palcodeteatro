import { useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import type { Lang } from "@/lib/catalog";

/** Small label shown next to text that is displayed in the non-active language. */
export function LanguageFallbackLabel({ lang }: { lang: Lang }) {
  const t = useTranslations("play");
  return (
    <Badge variant="outline" className="ml-2 align-middle">
      {t("fallbackLanguageLabel")} {lang === "es" ? "ES" : "EN"}
    </Badge>
  );
}
