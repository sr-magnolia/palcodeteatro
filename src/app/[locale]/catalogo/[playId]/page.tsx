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
import { pickText, playTitle, regionOf, runStatus, type PlayDetail } from "@/lib/catalog";
import { formatRunDates } from "@/lib/format";

export default async function PlayPage({
  params,
}: {
  params: Promise<{ locale: string; playId: string }>;
}) {
  const { locale, playId } = await params;
  setRequestLocale(locale);

  if (!/^\d{1,9}$/.test(playId)) notFound();
  const play = await fetchApi<PlayDetail>(`/api/plays/${playId}`);
  if (!play) notFound();

  const t = await getTranslations("catalog");
  const tp = await getTranslations("play");
  const tr = await getTranslations("production");

  const title = playTitle(play, locale);
  const synopsis = pickText(play.synopsis_es, play.synopsis_en, locale);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link href="/catalogo" className="text-sm text-palco-gold hover:underline">
        {t("backToCatalog")}
      </Link>

      <header className="mt-4 flex flex-col gap-6 sm:flex-row">
        <div className="relative aspect-[2/3] w-48 shrink-0 overflow-hidden rounded-lg border border-palco-border bg-palco-surface-2 sm:w-56">
          {play.photo_url ? (
            // Pre-signed S3 URL (expires); a plain <img> avoids image-optimizer caching of it.
            <img
              src={play.photo_url}
              alt={t("posterAlt", { title: title.text ?? "" })}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-4 text-center text-sm text-gray-600">
              {t("noPoster")}
            </div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h1 className="font-serif text-4xl font-bold text-white">
            {title.text}
            {title.isFallback && <LanguageFallbackLabel lang={title.lang} />}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-gray-400">
            <Badge variant="gold">{play.genre}</Badge>
            <RegionTag region={regionOf(play.origin_country)} />
            <span>{play.origin_country}</span>
            {play.premiere_year && <span>· {t("premiered", { year: play.premiere_year })}</span>}
          </div>
          <div className="mt-3 flex items-center gap-2 text-sm text-gray-400">
            <StarRating value={play.rating.average ?? 0} readOnly starSize={18} />
            <span>
              {play.rating.average !== null
                ? `${play.rating.average.toFixed(1)} (${play.rating.count})`
                : t("unrated")}
            </span>
          </div>
        </div>
      </header>

      <PlayManager
        play={{
          id: play.id,
          title_es: play.title_es,
          title_en: play.title_en,
          synopsis_es: play.synopsis_es,
          synopsis_en: play.synopsis_en,
          genre: play.genre,
          origin_country: play.origin_country,
          premiere_year: play.premiere_year,
          hasPoster: Boolean(play.photo_url),
        }}
      />

      <section className="mt-10">
        <h2 className="mb-3 font-serif text-2xl font-semibold text-white">{tp("synopsis")}</h2>
        {synopsis.text ? (
          <p className="max-w-3xl whitespace-pre-line leading-relaxed text-gray-300">
            {synopsis.text}
            {synopsis.isFallback && <LanguageFallbackLabel lang={synopsis.lang} />}
          </p>
        ) : (
          <p className="text-sm text-gray-500">—</p>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{tp("productions")}</h2>
        {play.productions.length === 0 ? (
          <p className="text-sm text-gray-400">{tp("noProductions")}</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {play.productions.map((p) => {
              const status = runStatus(p.start_date, p.end_date);
              return (
                <li key={p.id}>
                  <Link href={`/producciones/${p.id}`} className="block">
                    <Card className="transition-colors hover:border-palco-gold/40">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-serif text-lg font-semibold text-white">
                          {p.theater?.name ?? p.city}
                        </h3>
                        {status === "active" && <Badge variant="success">{tr("onStage")}</Badge>}
                        {status === "upcoming" && <Badge variant="info">{tr("comingSoon")}</Badge>}
                        {status === "ended" && <Badge variant="outline">{tr("ended")}</Badge>}
                      </div>
                      <p className="mt-1 flex items-center gap-2 text-sm text-gray-400">
                        <RegionTag region={regionOf(p.country)} compact />
                        {p.city}, {p.country}
                      </p>
                      <p className="mt-1 text-sm text-gray-400">
                        {formatRunDates(p.start_date, p.end_date, locale, tr)}
                      </p>
                      {p.companies.length > 0 && (
                        <p className="mt-1 text-sm text-gray-500">
                          {p.companies.map((c) => c.name).join(", ")}
                        </p>
                      )}
                    </Card>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
