-- Moved from prisma/migrations/20250109000000_identity_games/migration.sql (Prisma schema history).
-- CreateEnum
CREATE TYPE "KillSpareVoteType" AS ENUM ('kill', 'spare');

-- CreateTable
CREATE TABLE "identity_games" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "dream_role_production_id" INTEGER,
    "dream_role_character" TEXT,
    "thousand_times_production_id" INTEGER,
    "thousand_times_updated_at" TIMESTAMP(3),
    "would_live_in_production_id" INTEGER,
    "would_live_protagonist" BOOLEAN,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "identity_games_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "thousand_times_history" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "production_id" INTEGER NOT NULL,
    "chosen_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "thousand_times_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kill_spare_rounds" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "played_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "kill_spare_rounds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "kill_spare_votes" (
    "round_id" INTEGER NOT NULL,
    "production_id" INTEGER NOT NULL,
    "vote" "KillSpareVoteType" NOT NULL,

    CONSTRAINT "kill_spare_votes_pkey" PRIMARY KEY ("round_id","production_id")
);

-- CreateTable
CREATE TABLE "badges" (
    "id" SERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "name_es" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "icon" TEXT NOT NULL,

    CONSTRAINT "badges_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_badges" (
    "user_id" INTEGER NOT NULL,
    "badge_id" INTEGER NOT NULL,
    "earned_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "user_badges_pkey" PRIMARY KEY ("user_id","badge_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "identity_games_user_id_key" ON "identity_games"("user_id");

-- CreateIndex
CREATE INDEX "identity_games_dream_role_production_id_idx" ON "identity_games"("dream_role_production_id");

-- CreateIndex
CREATE INDEX "identity_games_thousand_times_production_id_idx" ON "identity_games"("thousand_times_production_id");

-- CreateIndex
CREATE INDEX "identity_games_would_live_in_production_id_idx" ON "identity_games"("would_live_in_production_id");

-- CreateIndex
CREATE INDEX "thousand_times_history_user_id_chosen_at_idx" ON "thousand_times_history"("user_id", "chosen_at");

-- CreateIndex
CREATE INDEX "thousand_times_history_production_id_idx" ON "thousand_times_history"("production_id");

-- CreateIndex
CREATE INDEX "kill_spare_rounds_user_id_played_at_idx" ON "kill_spare_rounds"("user_id", "played_at");

-- CreateIndex
CREATE INDEX "kill_spare_votes_production_id_vote_idx" ON "kill_spare_votes"("production_id", "vote");

-- CreateIndex
CREATE UNIQUE INDEX "badges_slug_key" ON "badges"("slug");

-- CreateIndex
CREATE INDEX "user_badges_badge_id_idx" ON "user_badges"("badge_id");

-- AddForeignKey
ALTER TABLE "identity_games" ADD CONSTRAINT "identity_games_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_games" ADD CONSTRAINT "identity_games_dream_role_production_id_fkey" FOREIGN KEY ("dream_role_production_id") REFERENCES "productions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_games" ADD CONSTRAINT "identity_games_thousand_times_production_id_fkey" FOREIGN KEY ("thousand_times_production_id") REFERENCES "productions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "identity_games" ADD CONSTRAINT "identity_games_would_live_in_production_id_fkey" FOREIGN KEY ("would_live_in_production_id") REFERENCES "productions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thousand_times_history" ADD CONSTRAINT "thousand_times_history_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "thousand_times_history" ADD CONSTRAINT "thousand_times_history_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kill_spare_rounds" ADD CONSTRAINT "kill_spare_rounds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kill_spare_votes" ADD CONSTRAINT "kill_spare_votes_round_id_fkey" FOREIGN KEY ("round_id") REFERENCES "kill_spare_rounds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "kill_spare_votes" ADD CONSTRAINT "kill_spare_votes_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_badges" ADD CONSTRAINT "user_badges_badge_id_fkey" FOREIGN KEY ("badge_id") REFERENCES "badges"("id") ON DELETE CASCADE ON UPDATE CASCADE;
