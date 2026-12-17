-- AlterTable
-- Key of the correct option for trivia questions; NULL for opinion questions.
ALTER TABLE "daily_questions" ADD COLUMN "correct_answer" TEXT;
