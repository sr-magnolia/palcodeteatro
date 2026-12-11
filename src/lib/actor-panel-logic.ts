/**
 * Pure logic of the actor audience panel (Requirement 9.2): validation of the
 * recognition body and selection of the most frequent fan(s).
 */
import { HttpError, int, rejectUnknownKeys, str } from "@/lib/api";

export const RECOGNITION_TYPES = ["public_thanks", "badge", "dm"] as const;
export type RecognitionTypeValue = (typeof RECOGNITION_TYPES)[number];

export type RecognitionInput = {
  fan_user_id: number;
  type: RecognitionTypeValue;
  message: string | null;
};

/** Validates POST /api/actor/recognitions: { fan_user_id, type, message? }. */
export function validateRecognition(body: Record<string, unknown>): RecognitionInput {
  rejectUnknownKeys(body, ["fan_user_id", "type", "message"]);
  const fan_user_id = int(body, "fan_user_id", { required: true, min: 1, max: 2_147_483_647 }) as number;
  if (typeof body.type !== "string" || !(RECOGNITION_TYPES as readonly string[]).includes(body.type)) {
    throw new HttpError(400, `"type" must be one of: ${RECOGNITION_TYPES.join(", ")}.`);
  }
  const type = body.type as RecognitionTypeValue;
  const message = str(body, "message", { max: 1000, nullable: true }) ?? null;
  if (type !== "badge" && message === null) {
    throw new HttpError(400, `"message" is required for type "${type}".`);
  }
  return { fan_user_id, type, message };
}

/** Fans tied for the highest visit count (empty input gives an empty list). */
export function mostFrequentFans<T extends { visits: number }>(fans: readonly T[]): T[] {
  const max = fans.reduce((m, f) => Math.max(m, f.visits), 0);
  return max === 0 ? [] : fans.filter((f) => f.visits === max);
}
