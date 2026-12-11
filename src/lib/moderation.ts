/**
 * Content moderation logic (Requirement: admin moderation). Hiding a review
 * only flips `is_hidden`; the row stays in the database and every public query
 * filters on `is_hidden: false`.
 */

export const MODERATION_ACTIONS = ["hide", "unhide", "delete", "spoiler", "dismiss"] as const;
export type ModerationAction = (typeof MODERATION_ACTIONS)[number];

export type ReportedReviewDto = {
  id: number;
  production_id: number;
  production_title: string;
  overall_score: number | null;
  review_text: string | null;
  review_language: string;
  has_spoiler: boolean;
  is_hidden: boolean;
  created_at: string;
  report_count: number;
  reasons: string[];
};

/** Prisma `data` patch for the actions that update the review row. */
export function reviewPatchFor(action: ModerationAction): { is_hidden?: boolean; has_spoiler?: boolean } | null {
  switch (action) {
    case "hide":
      return { is_hidden: true };
    case "unhide":
      return { is_hidden: false };
    case "spoiler":
      return { has_spoiler: true };
    default:
      return null;
  }
}

export function isModerationAction(value: unknown): value is ModerationAction {
  return typeof value === "string" && (MODERATION_ACTIONS as readonly string[]).includes(value);
}
