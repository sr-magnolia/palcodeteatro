-- The daily question is now picked at random from the pool of each language
-- (src/lib/daily.ts), so `play_date` becomes the creation date and the
-- one-question-per-date-and-language rule no longer applies.
ALTER TABLE "daily_questions" RENAME COLUMN "play_date" TO "fecha_creacion";
DROP INDEX "daily_questions_play_date_language_key";
CREATE INDEX "daily_questions_language_idx" ON "daily_questions"("language");
