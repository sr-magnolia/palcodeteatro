/**
 * Rating/review access for the catalog API.
 *
 * The review models land in task 10. Until then these helpers return empty
 * lists and null averages so the catalog endpoints work without them. When
 * task 10 adds the models, only this file needs to change.
 */

export type RatingSummary = {
  average: number | null;
  count: number;
};

export type ReviewItem = {
  id: number;
  overall_score: number | null;
  review_text: string | null;
  review_language: "es" | "en";
  has_spoiler: boolean;
  created_at: string;
};

export const EMPTY_RATING: RatingSummary = { average: null, count: 0 };

export async function getProductionRating(_productionId: number): Promise<RatingSummary> {
  return EMPTY_RATING;
}

export async function getProductionReviews(_productionId: number): Promise<ReviewItem[]> {
  return [];
}

export async function getPlayRatings(playIds: number[]): Promise<Map<number, RatingSummary>> {
  return new Map(playIds.map((id) => [id, EMPTY_RATING]));
}

/** Ids of plays whose average rating is >= `min`. No rating data yet, so none qualify. */
export async function getPlayIdsWithMinRating(_min: number): Promise<number[]> {
  return [];
}
