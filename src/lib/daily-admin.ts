/**
 * Validation for admin-managed daily questions (/api/admin/daily-question).
 */
import { HttpError, rejectUnknownKeys, str } from "@/lib/api";
import { DEFAULT_QUESTION_PAGE_SIZE, QUESTION_PAGE_SIZES } from "@/lib/pagination";
import { parseOptions, type QuestionLanguage, type QuestionOption } from "@/lib/daily";

export const MIN_OPTIONS = 2;
export const MAX_OPTIONS = 6;

export type QuestionContent = {
  question: string;
  options: QuestionOption[];
  /** Key of the correct option, or null for opinion questions. */
  correct_answer: string | null;
};

export type NewDailyQuestion = QuestionContent & { language: QuestionLanguage };

/** First of "a", "b", "c", ... that is not in `used`. */
function nextKey(used: Set<string>): string {
  for (let i = 0; i < 26; i++) {
    const key = String.fromCharCode(97 + i);
    if (!used.has(key)) return key;
  }
  throw new HttpError(400, `"options" has too many items.`);
}

/**
 * Shared by create and edit. Body fields:
 *   question: string
 *   options: { key?: string | null, label: string }[]  (2-6)
 *   correct_index?: number | null  (index in `options`; null/absent = opinion question)
 * An option with a `key` keeps it (so stored answers stay valid); one without gets a new key.
 */
function parseContent(
  body: Record<string, unknown>,
  existingKeys: ReadonlySet<string> = new Set()
): QuestionContent {
  const question = str(body, "question", { required: true, max: 300 }) as string;

  if (!Array.isArray(body.options)) throw new HttpError(400, `"options" must be an array.`);
  if (body.options.length < MIN_OPTIONS || body.options.length > MAX_OPTIONS) {
    throw new HttpError(400, `"options" must have between ${MIN_OPTIONS} and ${MAX_OPTIONS} items.`);
  }

  const parsed = body.options.map((o) => {
    const raw = typeof o === "object" && o !== null ? (o as Record<string, unknown>) : null;
    const label = typeof raw?.label === "string" ? raw.label.trim() : "";
    if (label.length === 0 || label.length > 120) {
      throw new HttpError(400, `Each option needs a "label" of 1 to 120 characters.`);
    }
    const key = raw?.key;
    if (key !== undefined && key !== null && (typeof key !== "string" || !/^[\w-]{1,50}$/.test(key))) {
      throw new HttpError(400, `Option "key" must be 1 to 50 letters, digits, "_" or "-".`);
    }
    return { key: (key as string | null | undefined) ?? null, label };
  });

  const usedKeys = new Set<string>();
  for (const o of parsed) {
    if (o.key === null) continue;
    if (!existingKeys.has(o.key)) {
      throw new HttpError(400, `Option key "${o.key}" does not belong to this question.`);
    }
    if (usedKeys.has(o.key)) throw new HttpError(400, `Option keys must be unique.`);
    usedKeys.add(o.key);
  }
  if (new Set(parsed.map((o) => o.label.toLowerCase())).size !== parsed.length) {
    throw new HttpError(400, `"options" must not contain duplicates.`);
  }
  const options = parsed.map((o) => {
    if (o.key !== null) return { key: o.key, label: o.label };
    // Never reuse the key of a removed option: stored answers still point at it.
    const key = nextKey(new Set([...usedKeys, ...existingKeys]));
    usedKeys.add(key);
    return { key, label: o.label };
  });

  let correct_answer: string | null = null;
  const idx = body.correct_index;
  if (idx !== undefined && idx !== null) {
    if (typeof idx !== "number" || !Number.isInteger(idx) || idx < 0 || idx >= options.length) {
      throw new HttpError(400, `"correct_index" must reference one of the options.`);
    }
    correct_answer = options[idx].key;
  }
  return { question, options, correct_answer };
}

/** POST body: { language: "es"|"en", question, options, correct_index? }. */
export function validateNewDailyQuestion(body: Record<string, unknown>): NewDailyQuestion {
  rejectUnknownKeys(body, ["language", "question", "options", "correct_index"]);
  if (body.language !== "es" && body.language !== "en") {
    throw new HttpError(400, `"language" must be one of: es, en.`);
  }
  return { language: body.language, ...parseContent(body) };
}

/**
 * PATCH body: { question, options, correct_index? }. The language cannot change.
 * `existingKeys` are the option keys the question has now.
 */
export function validateDailyQuestionEdit(
  body: Record<string, unknown>,
  existingKeys: ReadonlySet<string>
): QuestionContent {
  rejectUnknownKeys(body, ["question", "options", "correct_index"]);
  return parseContent(body, existingKeys);
}

function intParam(sp: URLSearchParams, key: string, def: number, min: number, max: number) {
  const raw = sp.get(key);
  if (raw === null || raw === "") return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `"${key}" must be an integer between ${min} and ${max}.`);
  }
  return n;
}

/** Query params `page` (from 1) and `pageSize` (10, 20 or 50) of the question list. */
export function parseQuestionPagination(sp: URLSearchParams): { page: number; pageSize: number } {
  const page = intParam(sp, "page", 1, 1, 100000);
  const pageSize = intParam(sp, "pageSize", DEFAULT_QUESTION_PAGE_SIZE, 1, 100);
  if (!(QUESTION_PAGE_SIZES as readonly number[]).includes(pageSize)) {
    throw new HttpError(400, `"pageSize" must be one of: ${QUESTION_PAGE_SIZES.join(", ")}.`);
  }
  return { page, pageSize };
}

export type AdminDailyQuestionDto = {
  id: number;
  language: QuestionLanguage;
  question: string;
  options: QuestionOption[];
  correct_answer: string | null;
  date_creation: string;
  answer_count: number;
  /** True when the viewer uploaded this question (only the author may edit it). */
  can_edit: boolean;
};

/** Columns read by the admin/producer daily-question endpoints. */
export const ADMIN_QUESTION_SELECT = {
  id: true,
  language: true,
  question: true,
  options: true,
  correct_answer: true,
  date_creation: true,
  created_by: true,
  _count: { select: { answers: true } },
} as const;

/** Only the user who uploaded a question may edit it; nobody owns a question with no author. */
export function isQuestionAuthor(question: { created_by: number | null }, userId: number): boolean {
  return question.created_by !== null && question.created_by === userId;
}

export function toAdminQuestionDto(
  row: {
    id: number;
    language: string;
    question: string;
    options: unknown;
    correct_answer: string | null;
    date_creation: Date;
    created_by: number | null;
    _count: { answers: number };
  },
  viewerId: number,
): AdminDailyQuestionDto {
  return {
    id: row.id,
    language: row.language === "en" ? "en" : "es",
    question: row.question,
    options: parseOptions(row.options),
    correct_answer: row.correct_answer,
    date_creation: row.date_creation.toISOString().slice(0, 10),
    answer_count: row._count.answers,
    can_edit: isQuestionAuthor(row, viewerId),
  };
}
