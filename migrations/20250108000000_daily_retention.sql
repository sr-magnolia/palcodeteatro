-- Moved from prisma/migrations/20250108000000_daily_retention/migration.sql (Prisma schema history).
-- CreateTable
CREATE TABLE "daily_questions" (
    "id" SERIAL NOT NULL,
    "question_es" TEXT NOT NULL,
    "question_en" TEXT NOT NULL,
    "play_date" DATE NOT NULL,
    "options" JSONB NOT NULL,

    CONSTRAINT "daily_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_answers" (
    "user_id" INTEGER NOT NULL,
    "question_id" INTEGER NOT NULL,
    "answer" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "daily_answers_pkey" PRIMARY KEY ("user_id","question_id")
);

-- CreateTable
CREATE TABLE "streaks" (
    "user_id" INTEGER NOT NULL,
    "current_streak" INTEGER NOT NULL DEFAULT 0,
    "last_activity_week" DATE NOT NULL,

    CONSTRAINT "streaks_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "daily_questions_play_date_key" ON "daily_questions"("play_date");

-- CreateIndex
CREATE INDEX "daily_answers_question_id_answer_idx" ON "daily_answers"("question_id", "answer");

-- AddForeignKey
ALTER TABLE "daily_answers" ADD CONSTRAINT "daily_answers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_answers" ADD CONSTRAINT "daily_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "daily_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "streaks" ADD CONSTRAINT "streaks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
