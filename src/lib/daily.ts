/**
 * Daily question (Requirement 6.2) and "On This Day" (Requirement 6.1) helpers.
 */

import { HttpError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export type QuestionOption = { key: string; label: string };

export type QuestionLanguage = "es" | "en";

export function parseLanguage(value: string | null): QuestionLanguage {
  return value === "en" ? "en" : "es";
}

export type DailyQuestionPayload = {
  id: number;
  /** Date the question was created (YYYY-MM-DD). */
  fecha_creacion: string;
  language: QuestionLanguage;
  question: string;
  /** Aggregated, community-visible results (also shown before answering). */
  options: (QuestionOption & { count: number; percent: number })[];
  total: number;
  my_answer: string | null;
  /**
   * Key of the correct option. Only revealed once the caller has answered, and
   * null for opinion questions (no correct answer).
   */
  correct_answer: string | null;
};

/** Today's date (UTC) at midnight, matching the `@db.Date` columns. */
export function todayUtc(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function parseOptions(raw: unknown): QuestionOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (o): o is QuestionOption =>
      typeof o === "object" &&
      o !== null &&
      typeof (o as QuestionOption).key === "string" &&
      typeof (o as QuestionOption).label === "string"
  );
}

/** 32-bit FNV-1a hash. Deterministic, so every visitor gets the same pick for a given day. */
function hashString(value: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}

/**
 * Picks the question of the day at random from `ids`. The pick depends only on
 * the UTC date, the language and the ids, so it is the same for everyone all day.
 * Each id gets a pseudo-random score for the day and the lowest score wins, so
 * adding a question to the pool only changes today's pick if the new question wins.
 */
export function pickQuestionId(
  ids: number[],
  language: QuestionLanguage,
  now = new Date()
): number | null {
  const day = todayUtc(now).toISOString().slice(0, 10);
  let best: { id: number; score: number } | null = null;
  for (const id of ids) {
    const score = hashString(`${day}:${language}:${id}`);
    if (best === null || score < best.score || (score === best.score && id < best.id)) {
      best = { id, score };
    }
  }
  return best?.id ?? null;
}

/** Question of the day in `language`, chosen at random from that language's pool. */
export async function findCurrentQuestion(language: QuestionLanguage, now = new Date()) {
  const rows = await prisma.dailyQuestion.findMany({ where: { language }, select: { id: true } });
  const id = pickQuestionId(
    rows.map((r) => r.id),
    language,
    now
  );
  return id === null ? null : prisma.dailyQuestion.findUnique({ where: { id } });
}
export async function buildQuestionPayload(
  question: NonNullable<Awaited<ReturnType<typeof findCurrentQuestion>>>,
  userId: number | null
): Promise<DailyQuestionPayload> {
  const [groups, mine] = await Promise.all([
    prisma.dailyAnswer.groupBy({
      by: ["answer"],
      where: { question_id: question.id },
      _count: { _all: true },
    }),
    userId === null
      ? null
      : prisma.dailyAnswer.findUnique({
          where: { user_id_question_id: { user_id: userId, question_id: question.id } },
          select: { answer: true },
        }),
  ]);
  const counts = new Map(groups.map((g) => [g.answer, g._count._all]));
  const total = [...counts.values()].reduce((a, b) => a + b, 0);
  return {
    id: question.id,
    fecha_creacion: question.fecha_creacion.toISOString().slice(0, 10),
    language: question.language === "en" ? "en" : "es",
    question: question.question,
    options: parseOptions(question.options).map((o) => {
      const count = counts.get(o.key) ?? 0;
      return { ...o, count, percent: total === 0 ? 0 : Math.round((count / total) * 100) };
    }),
    total,
    my_answer: mine?.answer ?? null,
    correct_answer: mine ? question.correct_answer : null,
  };
}

export function isValidOptionKey(question: { options: unknown }, key: string): boolean {
  return parseOptions(question.options).some((o) => o.key === key);
}

/** Parses an optional `date=YYYY-MM-DD` query value (client-local "today"). */
export function parseDateParam(value: string | null, fallback: Date): Date {
  if (value === null) return fallback;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) throw new HttpError(400, `"date" must be YYYY-MM-DD.`);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (d.toISOString().slice(0, 10) !== value)
    throw new HttpError(400, `"date" is not a valid date.`);
  return d;
}
