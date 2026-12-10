import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { StarRating } from "@/components/ui/StarRating";
import { LanguageFallbackLabel } from "@/components/catalog/LanguageFallbackLabel";
import { fetchApi } from "@/lib/api-server";
import {
  playTitle,
  regionOf,
  runStatus,
  type CastMember,
  type ProductionDetail,
} from "@/lib/catalog";
import { formatDate, formatRunDates } from "@/lib/format";

const ROLE_ORDER: CastMember["role"][] = ["actor", "director", "playwright", "designer"];

export default async function ProductionPage({
  params,
}: {
  params: Promise<{ locale: string; productionId: string }>;
}) {
  const { locale, productionId } = await params;
  setRequestLocale(locale);

  if (!/^\d{1,9}$/.test(productionId)) notFound();
  const production = await fetchApi<ProductionDetail>(`/api/productions/${productionId}`);
  if (!production) notFound();

  const t = await getTranslations("production");
  const tc = await getTranslations("catalog");
  const tr = await getTranslations("review");

  const title = playTitle(production.play, locale);
  const status = runStatus(production.start_date, production.end_date);
  const roleLabel: Record<CastMember["role"], string> = {
    actor: t("roleActor"),
    director: t("roleDirector"),
    playwright: t("rolePlaywright"),
    designer: t("roleDesigner"),
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href={`/catalogo/${production.play_id}`}
        className="text-sm text-palco-gold hover:underline"
      >
        {t("viewPlay")}
      </Link>

      <header className="mt-4">
        <h1 className="font-serif text-4xl font-bold text-white">
          {title.text}
          {title.isFallback && <LanguageFallbackLabel lang={title.lang} />}
        </h1>
        <p className="mt-2 flex flex-wrap items-center gap-2 text-gray-400">
          <RegionTag region={regionOf(production.country)} />
          {production.theater ? `${production.theater.name} · ` : ""}
          {production.city}, {production.country}
        </p>
        <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm text-gray-400 sm:grid-cols-3">
          {production.company && (
            <div>
              <dt className="inline text-gray-500">{t("company")}: </dt>
              <dd className="inline">{production.company.name}</dd>
            </div>
          )}
          <div>
            <dt className="inline text-gray-500">{t("language")}: </dt>
            <dd className="inline uppercase">{production.language}</dd>
          </div>
        </dl>
        <div className="mt-3 flex items-center gap-2 text-sm text-gray-400">
          <StarRating value={production.rating.average ?? 0} readOnly starSize={18} />
          <span>
            {production.rating.average !== null
              ? `${production.rating.average.toFixed(1)} (${production.rating.count})`
              : tc("unrated")}
          </span>
        </div>
      </header>

      {/* Cast */}
      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("cast")}</h2>
        {production.cast.length === 0 ? (
          <p className="text-sm text-gray-400">{t("noCast")}</p>
        ) : (
          <div className="space-y-6">
            {ROLE_ORDER.map((role) => {
              const members = production.cast.filter((m) => m.role === role);
              if (members.length === 0) return null;
              return (
                <div key={role}>
                  <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-gray-500">
                    {roleLabel[role]}
                  </h3>
                  <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {members.map((m) => (
                      <li key={m.person_id}>
                        <Card>
                          <p className="font-medium text-white">{m.name}</p>
                          {m.character_name && (
                            <p className="text-sm text-gray-400">
                              {t("asCharacter", { character: m.character_name })}
                            </p>
                          )}
                          {m.role_in_production && (
                            <p className="text-xs text-gray-500">{m.role_in_production}</p>
                          )}
                        </Card>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Upcoming performances (derived from the run dates; no per-show data yet) */}
      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("upcoming")}</h2>
        {status === "active" || status === "upcoming" ? (
          <Card>
            <div className="flex items-center gap-2">
              <Badge variant={status === "active" ? "success" : "info"}>
                {status === "active" ? t("onStage") : t("comingSoon")}
              </Badge>
              <span className="text-sm text-gray-300">
                {formatRunDates(production.start_date, production.end_date, locale, t)}
              </span>
            </div>
          </Card>
        ) : (
          <p className="text-sm text-gray-400">{t("noUpcoming")}</p>
        )}
      </section>

      {/* Reviews */}
      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("reviews")}</h2>
        {production.reviews.length === 0 ? (
          <p className="text-sm text-gray-400">{t("noReviews")}</p>
        ) : (
          <ul className="space-y-4">
            {production.reviews.map((r) => (
              <li key={r.id}>
                <Card>
                  <div className="flex flex-wrap items-center gap-3">
                    {r.overall_score !== null && (
                      <StarRating value={r.overall_score} readOnly starSize={16} />
                    )}
                    <Badge variant="outline">{r.review_language.toUpperCase()}</Badge>
                    {r.has_spoiler && <Badge variant="warning">{tr("spoilerTag")}</Badge>}
                    <span className="ml-auto text-xs text-gray-500">
                      {formatDate(r.created_at, locale)}
                    </span>
                  </div>
                  {r.review_text && (
                    <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-300">
                      {r.review_text}
                    </p>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
