-- Daily questions become independent per language (no translation pairs).
-- One row per (play_date, language); options become [{ key, label }].

-- AlterTable
ALTER TABLE "daily_questions" ADD COLUMN "language" TEXT NOT NULL DEFAULT 'es';
ALTER TABLE "daily_questions" ADD COLUMN "question" TEXT;

-- DropIndex (one row per date no longer holds)
DROP INDEX "daily_questions_play_date_key";

-- Insert the English version of each existing question as its own row.
-- Existing answers stay with the Spanish row (their option keys are unchanged).
INSERT INTO "daily_questions" ("language", "question", "play_date", "options", "correct_answer")
SELECT 'en',
       q."question_en",
       q."play_date",
       COALESCE(
         (SELECT jsonb_agg(jsonb_build_object('key', o->>'key', 'label', o->>'label_en') ORDER BY ord)
            FROM jsonb_array_elements(q."options") WITH ORDINALITY AS t(o, ord)),
         '[]'::jsonb
       ),
       q."correct_answer"
  FROM "daily_questions" q
 WHERE q."language" = 'es';

-- Convert the original (Spanish) rows.
UPDATE "daily_questions" q
   SET "question" = q."question_es",
       "options" = COALESCE(
         (SELECT jsonb_agg(jsonb_build_object('key', o->>'key', 'label', o->>'label_es') ORDER BY ord)
            FROM jsonb_array_elements(q."options") WITH ORDINALITY AS t(o, ord)),
         '[]'::jsonb
       )
 WHERE q."language" = 'es' AND q."question" IS NULL;

-- The INSERT must run before the UPDATE: it reads label_en from the old options.
-- Finalize the columns.
ALTER TABLE "daily_questions" ALTER COLUMN "question" SET NOT NULL;
ALTER TABLE "daily_questions" DROP COLUMN "question_es";
ALTER TABLE "daily_questions" DROP COLUMN "question_en";

-- CreateIndex
CREATE UNIQUE INDEX "daily_questions_play_date_language_key" ON "daily_questions"("play_date", "language");
