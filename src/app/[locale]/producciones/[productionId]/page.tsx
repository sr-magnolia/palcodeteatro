import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { StarRating } from "@/components/ui/StarRating";
import { LanguageFallbackLabel } from "@/components/catalog/LanguageFallbackLabel";
import { PlayManager } from "@/components/catalog/PlayManager";
import { fetchApi } from "@/lib/api-server";
import {
  playTitle,
  regionOf,
  runStatus,
  type CastMember,
  type ProductionDetail,
} from "@/lib/catalog";
import { formatPerformance, formatPrice, formatRunDates } from "@/lib/format";
import { ProductionScheduleEditor } from "@/components/production/ProductionScheduleEditor";
import { MarkSeenButton } from "@/components/diary/MarkSeenButton";
import { AddToListButton } from "@/components/lists/AddToListButton";
import { FollowCompanyButton } from "@/components/profile/FollowCompanyButton";
import { ProductionReviews } from "@/components/reviews/ProductionReviews";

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

  const title = playTitle(production.play, locale);
  const status = runStatus(production.start_date, production.end_date);
  const cancelled = production.status === "cancelled";
  const timeZone = production.theater?.timezone ?? null;
  const now = new Date();
  const upcomingShows = production.performances.filter((p) => new Date(p.starts_at) >= now);
  const price = formatPrice(production.price_min, production.price_max, production.currency, locale);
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

      <header className="mt-4 flex flex-col gap-6 sm:flex-row">
        <div className="relative aspect-[2/3] w-48 shrink-0 overflow-hidden rounded-lg border border-palco-border bg-palco-surface-2 sm:w-56">
          {production.play.photo_url ? (
            // Pre-signed S3 URL (expires); a plain <img> avoids image-optimizer caching of it.
            <img
              src={production.play.photo_url}
              alt={tc("posterAlt", { title: title.text ?? "" })}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-gray-600">
              {tc("noPoster")}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
        {production.photo_url && (
          // Pre-signed S3 URL (expires); a plain <img> avoids image-optimizer caching of it.
          <img
            src={production.photo_url}
            alt={t("photoAlt", { title: title.text ?? "" })}
            className="mb-6 max-h-96 w-full rounded-lg object-cover"
          />
        )}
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
          {production.companies.length > 0 && (
            <div>
              <dt className="inline text-gray-500">{t("company")}: </dt>
              <dd className="inline">{production.companies.map((c) => c.name).join(", ")}</dd>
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
        {(cancelled || price || production.ticket_url) && (
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-gray-300">
            {cancelled && <Badge variant="crimson">{t("cancelled")}</Badge>}
            {price && (
              <span>
                {t("prices")}: {price}
              </span>
            )}
            {production.ticket_url && (
              <a
                href={production.ticket_url}
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-palco-gold hover:underline"
              >
                {t("buyTickets")}
              </a>
            )}
          </div>
        )}
        <div className="mt-4 flex flex-wrap items-start gap-3">
          <MarkSeenButton
            productionId={production.id}
            country={production.country}
            city={production.city}
            theaterId={production.theater?.id ?? null}
          />
          <AddToListButton productionId={production.id} />
          {production.companies.map((c) => (
            <FollowCompanyButton key={c.id} companyId={c.id} name={c.name} />
          ))}
        </div>
        </div>
      </header>
      <PlayManager
        play={{
          id: production.play_id,
          title_es: production.play.title_es,
          title_en: production.play.title_en,
          synopsis_es: production.play.synopsis_es,
          synopsis_en: production.play.synopsis_en,
          genre: production.play.genre,
          origin_country: production.play.origin_country,
          premiere_year: production.play.premiere_year,
          hasPoster: Boolean(production.play.photo_url),
        }}
      />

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

      {/* Upcoming performances: the individual shows when they are loaded, else the run dates */}
      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("upcoming")}</h2>
        {upcomingShows.length > 0 ? (
          <ul className="space-y-2">
            {upcomingShows.map((p) => (
              <li key={p.id}>
                <Card>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-white">{formatPerformance(p.starts_at, locale, timeZone)}</span>
                    {p.hall && <span className="text-xs text-gray-500">{p.hall}</span>}
                    {p.status === "sold_out" && <Badge variant="warning">{t("soldOut")}</Badge>}
                    {p.status === "cancelled" && <Badge variant="crimson">{t("performanceCancelled")}</Badge>}
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        ) : (status === "active" || status === "upcoming") && !cancelled ? (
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
      {/* Tour: every stop of the tour this run belongs to */}
      {production.tour && production.tour.stops.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 font-serif text-2xl font-semibold text-white">
            {t("tour")}: {production.tour.name}
          </h2>
          <ol className="space-y-2">
            {production.tour.stops.map((stop) => {
              const here = stop.id === production.id;
              return (
                <li key={stop.id}>
                  <Card className={here ? "border-palco-gold/50" : ""}>
                    <div className="flex flex-wrap items-center gap-2">
                      {here ? (
                        <span className="font-medium text-palco-gold">
                          {stop.city}, {stop.country}
                        </span>
                      ) : (
                        <Link
                          href={`/producciones/${stop.id}`}
                          className="font-medium text-white hover:underline"
                        >
                          {stop.city}, {stop.country}
                        </Link>
                      )}
                      {here && <Badge variant="gold">{t("tourHere")}</Badge>}
                      {stop.status === "cancelled" && <Badge variant="crimson">{t("cancelled")}</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-gray-400">
                      {stop.theater ? `${stop.theater.name} · ` : ""}
                      {formatRunDates(stop.start_date, stop.end_date, locale, t)}
                    </p>
                  </Card>
                </li>
              );
            })}
          </ol>
        </section>
      )}
      <ProductionScheduleEditor
        productionId={production.id}
        playId={production.play_id}
        timeZone={timeZone}
        tourId={production.tour_id ?? null}
        tourOrder={production.tour_order ?? null}
        cancelled={cancelled}
      />

      <ProductionReviews productionId={production.id} />
    </div>
  );
}
