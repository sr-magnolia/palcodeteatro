-- daily_questions: record when and by whom each question was uploaded.
-- The creation date column is named `date_creation`. If an environment already
-- has a `fecha_creacion` column it is renamed (keeping its data); otherwise the
-- column is added.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'daily_questions' AND column_name = 'fecha_creacion'
  ) THEN
    ALTER TABLE "daily_questions" RENAME COLUMN "fecha_creacion" TO "date_creation";
  ELSE
    ALTER TABLE "daily_questions" ADD COLUMN IF NOT EXISTS "date_creation" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
  END IF;
END $$;

-- Author of the question (users.id). NULL for rows created before this change.
ALTER TABLE "daily_questions" ADD COLUMN IF NOT EXISTS "created_by" INTEGER;

-- CreateIndex
CREATE INDEX IF NOT EXISTS "daily_questions_created_by_idx" ON "daily_questions"("created_by");

-- AddForeignKey
ALTER TABLE "daily_questions" ADD CONSTRAINT "daily_questions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
