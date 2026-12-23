import { notFound } from "next/navigation";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { StarRating } from "@/components/ui/StarRating";
import { AddSeenShows } from "@/components/profile/AddSeenShows";
import { AdminDashboardLink } from "@/components/profile/AdminDashboardLink";
import { DailyQuestionsLink } from "@/components/profile/DailyQuestionsLink";
import { EditProfileLink } from "@/components/profile/EditProfileLink";
import { FollowButton } from "@/components/profile/FollowButton";
import { Passport } from "@/components/passport/Passport";
import { AffinityUsers } from "@/components/profile/AffinityUsers";
import { RetentionSection } from "@/components/profile/RetentionSection";
import { SeasonProgress } from "@/components/profile/SeasonProgress";
import { WrappedButton } from "@/components/profile/WrappedButton";
import { fetchApi } from "@/lib/api-server";
import { pickText } from "@/lib/catalog";
import { formatDate } from "@/lib/format";
import { GENRES } from "@/lib/onboarding-constants";
import type { CountItem, Profile, ProfileProduction } from "@/lib/profile";

function StatList({ title, items }: { title: string; items: CountItem[] }) {
  return (
    <Card>
      <h3 className="mb-2 text-sm font-medium uppercase tracking-wide text-gray-500">{title}</h3>
      <ul className="space-y-1 text-sm text-gray-300">
        {items.map((i) => (
          <li key={i.name} className="flex justify-between gap-2">
            <span className="truncate">{i.name}</span>
            <span className="text-gray-500">{i.count}</span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default async function ProfilePage({
  params,
}: {
  params: Promise<{ locale: string; username: string }>;
}) {
  const { locale, username } = await params;
  setRequestLocale(locale);

  const profile = await fetchApi<Profile>(`/api/users/${encodeURIComponent(username)}`);
  if (!profile) notFound();

  const t = await getTranslations("profile");
  const tOnboarding = await getTranslations("onboarding");
  const title = (p: ProfileProduction) => pickText(p.title_es, p.title_en, locale).text ?? "";
  const productionLink = (p: ProfileProduction) => (
    <Link href={`/producciones/${p.id}`} className="text-white hover:text-palco-gold">
      {title(p)}
    </Link>
  );

  const { stats, progress, tastes } = profile;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl font-bold text-white">{profile.user.display_name}</h1>
          <p className="mt-1 text-gray-400">@{profile.user.username}</p>
          <p className="mt-2 text-sm text-gray-500">
            {t("memberSince", { date: formatDate(profile.user.created_at, locale) })}
            {" · "}
            {t("followersCount", { count: profile.followers })}
            {" · "}
            {t("followingCount", { count: profile.following })}
          </p>
        </div>
        <div className="flex flex-col items-end gap-2">
          <FollowButton username={profile.user.username} />
          <EditProfileLink username={profile.user.username} />
          <DailyQuestionsLink username={profile.user.username} />
          <AdminDashboardLink username={profile.user.username} />
        </div>
      </header>

      <RetentionSection username={profile.user.username} />
      <AddSeenShows username={profile.user.username} />
      <SeasonProgress username={profile.user.username} />
      <AffinityUsers username={profile.user.username} />
      <WrappedButton username={profile.user.username} />

      <section className="mt-10">
        <Passport userId={profile.user.id} />
      </section>

      {(tastes.genres.length > 0 || tastes.region || tastes.city) && (
        <section className="mt-6" aria-label={t("tastesTitle")}>
          <div className="flex flex-wrap items-center gap-2">
            {tastes.genres.map((g) => {
              const genre = GENRES.find((x) => x.value === g);
              return (
                <Badge key={g} variant="outline">
                  {genre ? tOnboarding(`genres.${genre.key}`) : g}
                </Badge>
              );
            })}
            {tastes.region && <RegionTag region={tastes.region} />}
            {tastes.city && <span className="text-sm text-gray-400">{tastes.city}</span>}
          </div>
        </section>
      )}

      <section className="mt-8 grid gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-sm text-gray-500">{t("seenPlays")}</p>
          <p className="mt-1 font-serif text-3xl font-bold text-white">{profile.viewed.total}</p>
        </Card>
        <Card>
          <p className="text-sm text-gray-500">{t("averageRating")}</p>
          {profile.rating.average === null ? (
            <p className="mt-1 text-gray-400">{t("noRating")}</p>
          ) : (
            <div className="mt-1 flex items-center gap-2">
              <span className="font-serif text-3xl font-bold text-white">
                {profile.rating.average.toFixed(1)}
              </span>
              <StarRating value={profile.rating.average} readOnly starSize={18} />
              <span className="text-xs text-gray-500">
                {t("ratingCount", { count: profile.rating.count })}
              </span>
            </div>
          )}
        </Card>
      </section>

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("recentPlays")}</h2>
        {profile.viewed.recent.length === 0 ? (
          <p className="text-sm text-gray-400">{t("noPlays")}</p>
        ) : (
          <ul className="space-y-2">
            {profile.viewed.recent.map((e) => (
              <li key={e.id}>
                <Card className="flex flex-wrap items-center gap-3">
                  {productionLink(e.production)}
                  <span className="text-sm text-gray-500">
                    {e.production.city}, {e.production.country}
                  </span>
                  <span className="ml-auto text-xs text-gray-500">
                    {formatDate(e.seen_at, locale)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("stats")}</h2>
        {stats ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <StatList title={t("statsCountries")} items={stats.countries} />
            <StatList title={t("statsCities")} items={stats.cities} />
            <StatList title={t("statsGenres")} items={stats.genres} />
            <StatList title={t("statsCompanies")} items={stats.companies} />
          </div>
        ) : (
          <Card>
            <h3 className="font-medium text-white">{t("progressTitle")}</h3>
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={progress.target}
              aria-valuenow={progress.count}
              className="mt-3 h-2 overflow-hidden rounded-full bg-palco-surface-2"
            >
              <div
                className="h-full bg-palco-gold"
                style={{ width: `${(progress.count / progress.target) * 100}%` }}
              />
            </div>
            <p className="mt-2 text-sm text-gray-400">
              {t("progressText", {
                count: progress.count,
                target: progress.target,
                remaining: progress.target - progress.count,
              })}
            </p>
          </Card>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">
          {t("featuredReviews")}
        </h2>
        {profile.featured_reviews.length === 0 ? (
          <p className="text-sm text-gray-400">{t("noReviews")}</p>
        ) : (
          <ul className="space-y-4">
            {profile.featured_reviews.map((r) => (
              <li key={r.id}>
                <Card>
                  <div className="flex flex-wrap items-center gap-3">
                    {productionLink(r.production)}
                    {r.overall_score !== null && (
                      <StarRating value={r.overall_score} readOnly starSize={16} />
                    )}
                    <Badge variant="outline">{r.review_language.toUpperCase()}</Badge>
                    <RegionTag region={r.region_tag} />
                    <span className="ml-auto text-xs text-gray-500">
                      {t("likesCount", { count: r.like_count })}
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

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("lists")}</h2>
        {profile.lists.length === 0 ? (
          <p className="text-sm text-gray-400">{t("noLists")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {profile.lists.map((l) => (
              <li key={l.id}>
                <Link href={`/listas/${l.id}`} className="block">
                  <Card className="transition-colors hover:border-palco-gold/50">
                    <p className="font-medium text-white">{l.name}</p>
                    <p className="text-sm text-gray-500">
                      {t("itemsCount", { count: l.item_count })}
                    </p>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="mt-10">
        <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("wishlist")}</h2>
        {profile.wishlist.length === 0 ? (
          <p className="text-sm text-gray-400">{t("wishlistEmpty")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {profile.wishlist.map((p) => (
              <li key={p.id}>
                <Card>
                  {productionLink(p)}
                  <p className="text-sm text-gray-500">
                    {p.city}, {p.country}
                  </p>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
