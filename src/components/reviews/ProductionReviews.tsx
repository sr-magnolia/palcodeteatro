"use client";

import { useCallback, useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { RegionTag } from "@/components/ui/RegionTag";
import { StarRating } from "@/components/ui/StarRating";
import { RadarChart, type CategoryAverage } from "@/components/reviews/RadarChart";
import { Link } from "@/i18n/navigation";
import { ReviewForm, type EditableReview } from "@/components/reviews/ReviewForm";
import { VoteButtons } from "@/components/reviews/VoteButtons";
import { authFetch, getIdToken } from "@/lib/client-auth";
import { formatDate } from "@/lib/format";
import type { Review } from "@/lib/catalog";

type LanguageFilter = "es" | "en" | "all";

type ReviewsResponse = {
  data: Review[];
  total: number;
  category_averages: CategoryAverage[];
};

const FILTERS: LanguageFilter[] = ["es", "en", "all"];

function ReportButton({ reviewId }: { reviewId: number }) {
  const t = useTranslations("moderation");
  const [state, setState] = useState<"idle" | "sent" | "error">("idle");

  async function report() {
    // Reporting requires an account; anonymous visitors are not prompted.
    if (!(await getIdToken())) return setState("error");
    try {
      const res = await authFetch(`/api/reviews/${reviewId}/report`, { method: "POST" });
      // 409 = own review: nothing to report, treat as no-op error.
      setState(res.ok ? "sent" : "error");
    } catch {
      setState("error");
    }
  }

  if (state === "sent") return <span className="text-xs text-gray-500">{t("reported")}</span>;
  return (
    <button
      type="button"
      onClick={() => void report()}
      className="text-xs text-gray-500 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-palco-gold"
    >
      {state === "error" ? t("reportError") : t("report")}
    </button>
  );
}

export function ProductionReviews({ productionId }: { productionId: number }) {
  const t = useTranslations("production");
  const tr = useTranslations("review");
  const locale = useLocale();

  // Default to the user's preferred review language (session language).
  const [filter, setFilter] = useState<LanguageFilter>(locale === "en" ? "en" : "es");
  const [result, setResult] = useState<ReviewsResponse | null>(null);
  const [failed, setFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  // undefined = still checking, null = the visitor has no review of this production.
  const [mine, setMine] = useState<EditableReview | null | undefined>(undefined);

  const load = useCallback(
    async (signal: AbortSignal) => {
      const qs = new URLSearchParams({ productionId: String(productionId) });
      if (filter !== "all") qs.set("language", filter);
      try {
        // authFetch sends the token when signed in, so the response includes my_vote and is_mine.
        const res = await authFetch(`/api/reviews?${qs}`, { signal });
        if (!res.ok) throw new Error(String(res.status));
        setResult((await res.json()) as ReviewsResponse);
        setFailed(false);
      } catch {
        if (!signal.aborted) setFailed(true);
      }
    },
    [productionId, filter]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load, reloadKey]);

  // Loaded once: the form keeps its own state after creating or saving a review.
  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        if (!(await getIdToken())) return setMine(null);
        const res = await authFetch(
          `/api/reviews/mine?productionId=${productionId}`,
          { signal: controller.signal }
        );
        const body = res.ok ? ((await res.json()) as { data: EditableReview | null }) : null;
        setMine(body?.data ?? null);
      } catch {
        if (!controller.signal.aborted) setMine(null);
      }
    })();
    return () => controller.abort();
  }, [productionId]);

  return (
    <section id="reviews" className="mt-10">
      <h2 className="mb-4 font-serif text-2xl font-semibold text-white">{t("reviews")}</h2>

      <div
        role="group"
        aria-label={tr("filterByLanguage")}
        className="mb-6 inline-flex overflow-hidden rounded-md border border-palco-border"
      >
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={[
              "px-4 py-1.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-palco-gold",
              filter === f
                ? "bg-palco-gold text-black"
                : "bg-palco-surface-2 text-gray-300 hover:text-white",
            ].join(" ")}
          >
            {f === "all" ? tr("allLanguages") : f.toUpperCase()}
          </button>
        ))}
      </div>

      {failed && <p className="mb-4 text-sm text-red-400">{tr("errorLoad")}</p>}

      {result && (
        <>
          <Card className="mb-6">
            <h3 className="mb-2 font-serif text-lg font-semibold text-white">{tr("radarTitle")}</h3>
            <RadarChart averages={result.category_averages} />
          </Card>

          {result.data.length === 0 ? (
            <p className="text-sm text-gray-400">{t("noReviews")}</p>
          ) : (
            <ul className="space-y-4">
              {result.data.map((r) => (
                <li key={r.id}>
                  <Card>
                    <div className="flex flex-wrap items-center gap-3">
                      {r.overall_score !== null && (
                        <StarRating value={r.overall_score} readOnly starSize={16} />
                      )}
                      <Badge variant="outline">{r.review_language.toUpperCase()}</Badge>
                      <RegionTag region={r.region_tag} />
                      {r.has_spoiler && <Badge variant="warning">{tr("spoilerTag")}</Badge>}
                      <ReportButton reviewId={r.id} />
                    </div>
                    <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-gray-500">
                      <span>{tr("by")}</span>
                      {r.author?.username ? (
                        <Link
                          href={`/perfil/${r.author.username}`}
                          className="font-medium text-gray-300 hover:text-white hover:underline"
                        >
                          {r.author.display_name}
                        </Link>
                      ) : (
                        <span className="font-medium text-gray-300">
                          {r.author?.display_name ?? tr("anonymousAuthor")}
                        </span>
                      )}
                      <span aria-hidden>·</span>
                      <time dateTime={r.created_at}>{formatDate(r.created_at, locale)}</time>
                      {r.edited_at && (
                        <Badge variant="outline" title={tr("editedOn", { date: formatDate(r.edited_at, locale) })}>
                          {tr("edited")}
                        </Badge>
                      )}
                    </p>
                    {r.review_text && (
                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-gray-300">
                        {r.review_text}
                      </p>
                    )}
                    <VoteButtons review={r} />
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {mine !== undefined && (
        <ReviewForm
          productionId={productionId}
          existing={mine}
          className="mt-8"
          onSubmitted={() => setReloadKey((k) => k + 1)}
        />
      )}
    </section>
  );
}
