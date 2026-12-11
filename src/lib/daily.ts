/**
 * Daily question (Requirement 6.2) and "On This Day" (Requirement 6.1) helpers.
 */

import { HttpError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

export type QuestionOption = { key: string; label_es: string; label_en: string };

export type DailyQuestionPayload = {
  id: number;
  play_date: string;
  question_es: string;
  question_en: string;
  /** Aggregated, community-visible results (also shown before answering). */
  options: (QuestionOption & { count: number; percent: number })[];
  total: number;
  my_answer: string | null;
};

/** Today's date (UTC) at midnight, matching the `@db.Date` columns. */
export function todayUtc(now = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function parseOptions(raw: unknown): QuestionOption[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(
    (o): o is QuestionOption =>
      typeof o === "object" &&
      o !== null &&
      typeof (o as QuestionOption).key === "string" &&
      typeof (o as QuestionOption).label_es === "string" &&
      typeof (o as QuestionOption).label_en === "string",
  );
}

/** Question published for today, or the most recent earlier one if none is scheduled. */
export async function findCurrentQuestion(now = new Date()) {
  return prisma.dailyQuestion.findFirst({
    where: { play_date: { lte: todayUtc(now) } },
    orderBy: { play_date: "desc" },
  });
}

export async function buildQuestionPayload(
  question: NonNullable<Awaited<ReturnType<typeof findCurrentQuestion>>>,
  userId: number | null,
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
    play_date: question.play_date.toISOString().slice(0, 10),
    question_es: question.question_es,
    question_en: question.question_en,
    options: parseOptions(question.options).map((o) => {
      const count = counts.get(o.key) ?? 0;
      return { ...o, count, percent: total === 0 ? 0 : Math.round((count / total) * 100) };
    }),
    total,
    my_answer: mine?.answer ?? null,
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
  if (d.toISOString().slice(0, 10) !== value) throw new HttpError(400, `"date" is not a valid date.`);
  return d;
}
