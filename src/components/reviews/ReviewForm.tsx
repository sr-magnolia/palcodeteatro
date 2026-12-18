"use client";

import { useState, type FormEvent } from "react";
import { useLocale, useTranslations } from "next-intl";
import { getIdToken } from "@/lib/client-auth";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { StarRating } from "@/components/ui/StarRating";
import {
  REVIEW_CATEGORIES,
  REVIEW_LANGUAGES,
  TEMPLATE_ROLES,
  type ReviewCategoryValue,
  type ReviewLanguageValue,
} from "@/lib/review-constants";

type TemplateRole = (typeof TEMPLATE_ROLES)[number];

/** undefined = untouched (not sent), null = "no opino", number = 1-5. */
type CategoryState = Partial<Record<ReviewCategoryValue, number | null>>;

const CATEGORY_KEYS = {
  text: "categoryText",
  performance: "categoryPerformance",
  direction: "categoryDirection",
  scenography: "categoryScenography",
  costume: "categoryCostume",
  lighting: "categoryLighting",
  sound: "categorySound",
} as const;

const TEMPLATE_LABEL_KEYS = {
  spectator: "templateSpectator",
  artist: "templateArtist",
  producer: "templateProducer",
} as const;

const TEMPLATE_PROMPT_KEYS = {
  spectator: "templatePromptSpectator",
  artist: "templatePromptArtist",
  producer: "templatePromptProducer",
} as const;

const LANGUAGE_KEYS = { es: "languageEs", en: "languageEn" } as const;

const FIELD =
  "w-full rounded-md border border-palco-border bg-palco-surface-2 px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-palco-gold";

/** The caller's published review, when the form is used to edit it. */
export type EditableReview = {
  id: number;
  overall_score: number | null;
  review_text: string | null;
  review_language: ReviewLanguageValue;
  has_spoiler: boolean;
  template_role: TemplateRole | null;
  categories?: { category: ReviewCategoryValue; score: number | null }[];
};

interface ReviewFormProps {
  productionId: number;
  /** If set, the form edits this review (PUT) instead of creating one. */
  existing?: EditableReview | null;
  diaryEntryId?: number | null;
  /** Called after the review has been created. */
  onSubmitted?: (review: unknown) => void;
  className?: string;
}

export function ReviewForm({
  productionId,
  existing,
  diaryEntryId,
  onSubmitted,
  className = "",
}: ReviewFormProps) {
  const t = useTranslations("review");
  const locale = useLocale();

  const isEdit = !!existing;
  const [overall, setOverall] = useState(existing?.overall_score ?? 0);
  const [categories, setCategories] = useState<CategoryState>(() =>
    Object.fromEntries((existing?.categories ?? []).map((c) => [c.category, c.score]))
  );
  const [text, setText] = useState(existing?.review_text ?? "");
  const [hasSpoiler, setHasSpoiler] = useState(existing?.has_spoiler ?? false);
  const [language, setLanguage] = useState<ReviewLanguageValue>(
    existing?.review_language ?? (locale === "en" ? "en" : "es")
  );
  const [role, setRole] = useState<TemplateRole | null>(existing?.template_role ?? null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  /** Template prompts in the active session language. */
  function promptFor(r: TemplateRole) {
    return t(TEMPLATE_PROMPT_KEYS[r]);
  }

  function isTemplateText(value: string) {
    const v = value.trim();
    return v === "" || TEMPLATE_ROLES.some((r) => promptFor(r).trim() === v);
  }

  function chooseRole(next: TemplateRole | null) {
    // Only replace the text if the user has not written anything of their own.
    if (isTemplateText(text)) setText(next ? promptFor(next) : "");
    setRole(next);
  }

  function setCategory(category: ReviewCategoryValue, value: number | null | undefined) {
    setCategories((prev) => {
      const next = { ...prev };
      if (value === undefined) delete next[category];
      else next[category] = value;
      return next;
    });
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);

    const reviewText = isTemplateText(text) ? "" : text.trim();
    const hasCategoryScore = Object.values(categories).some((v) => typeof v === "number");
    if (overall === 0 && !hasCategoryScore && reviewText === "") {
      setError(t("errorEmpty"));
      return;
    }

    setSubmitting(true);
    try {
      const token = await getIdToken();
      if (!token) {
        setError(t("errorAuth"));
        return;
      }

      const payload: Record<string, unknown> = {
        review_language: language,
        has_spoiler: hasSpoiler,
        template_role: role,
      };
      if (isEdit) {
        // PUT is a partial update: send explicit nulls so cleared fields are cleared.
        payload.overall_score = overall > 0 ? overall : null;
        payload.categories = categories;
        payload.review_text = reviewText !== "" ? reviewText : null;
      } else {
        payload.production_id = productionId;
        if (diaryEntryId != null) payload.diary_entry_id = diaryEntryId;
        if (overall > 0) payload.overall_score = overall;
        if (Object.keys(categories).length > 0) payload.categories = categories;
        if (reviewText !== "") payload.review_text = reviewText;
      }

      const res = await fetch(isEdit ? `/api/reviews/${existing.id}` : "/api/reviews", {
        method: isEdit ? "PUT" : "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.status === 401) {
        setError(t("errorAuth"));
        return;
      }
      if (res.status === 409) {
        setError(t("errorDuplicate"));
        return;
      }
      if (!res.ok) {
        setError(t("errorSubmit"));
        return;
      }
      const review: unknown = await res.json();
      if (isEdit) setSaved(true);
      else setDone(true);
      onSubmitted?.(review);
    } catch {
      setError(t("errorSubmit"));
    } finally {
      setSubmitting(false);
    }
  }

  if (done) {
    return (
      <Card className={className}>
        <p role="status" className="text-sm text-palco-gold">
          {t("submitted")}
        </p>
      </Card>
    );
  }

  return (
    <Card className={className}>
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        <h2 className="font-serif text-lg font-semibold text-white">{t(isEdit ? "editTitle" : "formTitle")}</h2>

        {/* Overall score */}
        <div className="space-y-2">
          <span className="block text-sm font-medium text-gray-300">{t("overallScore")}</span>
          <div className="flex items-center gap-3">
            <StarRating
              value={overall}
              onChange={setOverall}
              starSize={28}
              aria-label={t("starsAria", { score: overall })}
            />
            {overall > 0 && (
              <button
                type="button"
                className="text-xs text-gray-400 underline hover:text-white"
                onClick={() => setOverall(0)}
              >
                {t("clearScore")}
              </button>
            )}
          </div>
        </div>

        {/* Categories */}
        <fieldset className="space-y-3">
          <legend className="text-sm font-medium text-gray-300">{t("categories")}</legend>
          <p className="text-xs text-gray-500">{t("categoriesHint")}</p>
          <ul className="space-y-2">
            {REVIEW_CATEGORIES.map((category) => {
              const value = categories[category];
              const noOpinion = value === null;
              return (
                <li key={category} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm text-white">{t(CATEGORY_KEYS[category])}</span>
                  <div className="flex items-center gap-3">
                    <StarRating
                      // Category scores are whole numbers (1-5): round half stars up.
                      value={typeof value === "number" ? value : 0}
                      onChange={(v) => setCategory(category, v === 0 ? undefined : Math.ceil(v))}
                      readOnly={noOpinion}
                      starSize={20}
                      aria-label={`${t(CATEGORY_KEYS[category])}: ${t("starsAria", {
                        score: typeof value === "number" ? value : 0,
                      })}`}
                      className={noOpinion ? "opacity-40" : ""}
                    />
                    <label className="flex items-center gap-1.5 text-xs text-gray-300">
                      <input
                        type="checkbox"
                        checked={noOpinion}
                        onChange={(e) => setCategory(category, e.target.checked ? null : undefined)}
                        className="accent-palco-gold"
                      />
                      {t("noOpinion")}
                    </label>
                  </div>
                </li>
              );
            })}
          </ul>
        </fieldset>

        {/* Role template */}
        <div className="space-y-2">
          <label htmlFor="review-template" className="block text-sm font-medium text-gray-300">
            {t("template")}
          </label>
          <select
            id="review-template"
            className={FIELD}
            value={role ?? ""}
            onChange={(e) => chooseRole((e.target.value || null) as TemplateRole | null)}
          >
            <option value="">{t("templateNone")}</option>
            {TEMPLATE_ROLES.map((r) => (
              <option key={r} value={r}>
                {t(TEMPLATE_LABEL_KEYS[r])}
              </option>
            ))}
          </select>
          <p className="text-xs text-gray-500">{t("templateHint")}</p>
        </div>

        {/* Text + spoiler */}
        <div className="space-y-2">
          <label htmlFor="review-text" className="block text-sm font-medium text-gray-300">
            {t("text")}
          </label>
          <textarea
            id="review-text"
            rows={6}
            maxLength={10000}
            className={FIELD}
            placeholder={t("textPlaceholder")}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm text-gray-300">
            <input
              type="checkbox"
              checked={hasSpoiler}
              onChange={(e) => setHasSpoiler(e.target.checked)}
              className="accent-palco-gold"
            />
            {t("spoilerTag")}
          </label>
        </div>

        {/* Review language */}
        <div className="space-y-2">
          <label htmlFor="review-language" className="block text-sm font-medium text-gray-300">
            {t("language")}
          </label>
          <select
            id="review-language"
            className={FIELD}
            value={language}
            onChange={(e) => setLanguage(e.target.value as ReviewLanguageValue)}
          >
            {REVIEW_LANGUAGES.map((l) => (
              <option key={l} value={l}>
                {t(LANGUAGE_KEYS[l])}
              </option>
            ))}
          </select>
        </div>

        {error && (
          <p role="alert" className="text-sm text-red-400">
            {error}
          </p>
        )}

        {saved && (
          <p role="status" className="text-sm text-palco-gold">
            {t("updated")}
          </p>
        )}
        <Button type="submit" loading={submitting}>
          {isEdit
            ? submitting
              ? t("saving")
              : t("save")
            : submitting
              ? t("submitting")
              : t("submit")}
        </Button>
      </form>
    </Card>
  );
}
