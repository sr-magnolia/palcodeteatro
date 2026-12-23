-- Palco: initial schema (squash of the 2025-2026 migrations) plus reference data.
-- Part 1: tables, enums, indexes and foreign keys (generated from prisma/schema.prisma).
-- Part 2: server-only access (RLS on, no grants for anon/authenticated).
-- Part 3: seed data (daily questions, theaters, companies, plays), idempotent where the sources were.

-- ===== Part 1: schema =====
-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "PersonRole" AS ENUM ('actor', 'director', 'playwright', 'designer');

-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "ReviewLanguage" AS ENUM ('es', 'en');

-- CreateEnum
CREATE TYPE "TemplateRole" AS ENUM ('spectator', 'artist', 'producer');

-- CreateEnum
CREATE TYPE "RegionTag" AS ENUM ('mx', 'us', 'intl');

-- CreateEnum
CREATE TYPE "ReviewCategoryType" AS ENUM ('text', 'performance', 'direction', 'scenography', 'costume', 'lighting', 'sound');

-- CreateEnum
CREATE TYPE "UserRoleType" AS ENUM ('spectator', 'actor', 'producer', 'admin');

-- CreateEnum
CREATE TYPE "UiLanguage" AS ENUM ('es', 'en');

-- CreateEnum
CREATE TYPE "KillSpareVoteType" AS ENUM ('kill', 'spare');

-- CreateEnum
CREATE TYPE "RecognitionType" AS ENUM ('public_thanks', 'badge', 'dm');

-- CreateEnum
CREATE TYPE "DynamicType" AS ENUM ('comeback_challenge', 'group_checkin', 'premiere_critic', 'season_marathon');

-- CreateEnum
CREATE TYPE "DynamicStatus" AS ENUM ('pending', 'active', 'paused', 'ended');

-- CreateTable
CREATE TABLE "plays" (
    "id" SERIAL NOT NULL,
    "title_es" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "synopsis_es" TEXT,
    "synopsis_en" TEXT,
    "genre" TEXT NOT NULL,
    "origin_country" TEXT NOT NULL,
    "premiere_year" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "theaters" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "is_alternative_venue" BOOLEAN NOT NULL DEFAULT false,
    "created_by_sub" TEXT,
    "updated_by_sub" TEXT,

    CONSTRAINT "theaters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,
    "focus" TEXT,
    "base_city" TEXT,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productions" (
    "id" SERIAL NOT NULL,
    "play_id" INTEGER NOT NULL,
    "country" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "theater_id" INTEGER,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "language" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approval_status" "ApprovalStatus" NOT NULL DEFAULT 'approved',
    "created_by_sub" TEXT,
    "photo_key" TEXT,

    CONSTRAINT "productions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_companies" (
    "production_id" INTEGER NOT NULL,
    "company_id" INTEGER NOT NULL,

    CONSTRAINT "production_companies_pkey" PRIMARY KEY ("production_id","company_id")
);

-- CreateTable
CREATE TABLE "persons" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "role" "PersonRole" NOT NULL,
    "user_id" INTEGER,

    CONSTRAINT "persons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_persons" (
    "production_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "character_name" TEXT,
    "role_in_production" TEXT,

    CONSTRAINT "production_persons_pkey" PRIMARY KEY ("production_id","person_id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "cognito_sub" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "first_name" TEXT,
    "last_name" TEXT,
    "username" TEXT,
    "origin_country" TEXT,
    "ui_language" "UiLanguage" NOT NULL DEFAULT 'es',
    "review_language" "ReviewLanguage" NOT NULL DEFAULT 'es',
    "allow_actor_tracking" BOOLEAN NOT NULL DEFAULT false,
    "favorite_genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "main_region" "RegionTag",
    "home_city" TEXT,
    "onboarding_completed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_roles" (
    "user_id" INTEGER NOT NULL,
    "role" "UserRoleType" NOT NULL,
    "verified_at" TIMESTAMP(3),
    "verified_by" INTEGER,

    CONSTRAINT "user_roles_pkey" PRIMARY KEY ("user_id","role")
);

-- CreateTable
CREATE TABLE "role_requests" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "role" "UserRoleType" NOT NULL,
    "message" TEXT,
    "status" "ApprovalStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewed_at" TIMESTAMP(3),
    "reviewed_by" INTEGER,

    CONSTRAINT "role_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "follows" (
    "follower_id" INTEGER NOT NULL,
    "followee_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "follows_pkey" PRIMARY KEY ("follower_id","followee_id")
);

-- CreateTable
CREATE TABLE "lists" (
    "id" SERIAL NOT NULL,
    "user_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "region_filter" "RegionTag",
    "is_wishlist" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "list_items" (
    "list_id" INTEGER NOT NULL,
    "production_id" INTEGER NOT NULL,
    "added_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "list_items_pkey" PRIMARY KEY ("list_id","production_id")
);

-- CreateTable
CREATE TABLE "diary_entries" (
    "id" SERIAL NOT NULL,
    "user_sub" TEXT NOT NULL,
    "production_id" INTEGER NOT NULL,
    "seen_at" DATE NOT NULL,
    "seen_country" TEXT,
    "seen_city" TEXT,
    "theater_id" INTEGER,
    "seat_section" TEXT,
    "seat_row" TEXT,
    "seat_number" TEXT,
    "private_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "diary_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reviews" (
    "id" SERIAL NOT NULL,
    "user_sub" TEXT NOT NULL,
    "production_id" INTEGER NOT NULL,
    "diary_entry_id" INTEGER,
    "overall_score" DECIMAL(2,1),
    "review_text" TEXT,
    "review_language" "ReviewLanguage" NOT NULL,
    "has_spoiler" BOOLEAN NOT NULL DEFAULT false,
    "is_hidden" BOOLEAN NOT NULL DEFAULT false,
    "template_role" "TemplateRole",
    "region_tag" "RegionTag" NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_categories" (
    "id" SERIAL NOT NULL,
    "review_id" INTEGER NOT NULL,
    "category" "ReviewCategoryType" NOT NULL,
    "score" SMALLINT,

    CONSTRAINT "review_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_likes" (
    "user_sub" TEXT NOT NULL,
    "review_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_likes_pkey" PRIMARY KEY ("user_sub","review_id")
);

-- CreateTable
CREATE TABLE "review_reports" (
    "id" SERIAL NOT NULL,
    "review_id" INTEGER NOT NULL,
    "reporter_sub" TEXT NOT NULL,
    "reason" VARCHAR(500),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_at" TIMESTAMP(3),

    CONSTRAINT "review_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_questions" (
    "id" SERIAL NOT NULL,
    "language" TEXT NOT NULL DEFAULT 'es',
    "question" TEXT NOT NULL,
    "date_creation" DATE NOT NULL,
    "created_by" INTEGER,
    "options" JSONB NOT NULL,
    "correct_answer" TEXT,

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
    "production_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[],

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

-- CreateTable
CREATE TABLE "artist_recognitions" (
    "id" SERIAL NOT NULL,
    "actor_user_id" INTEGER NOT NULL,
    "fan_user_id" INTEGER NOT NULL,
    "type" "RecognitionType" NOT NULL,
    "message" TEXT,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artist_recognitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "engagement_dynamics" (
    "id" SERIAL NOT NULL,
    "company_id" INTEGER,
    "production_id" INTEGER NOT NULL,
    "type" "DynamicType" NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "conditions" JSONB NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3) NOT NULL,
    "approved_by" INTEGER,
    "status" "DynamicStatus" NOT NULL DEFAULT 'pending',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "engagement_dynamics_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dynamic_completions" (
    "user_id" INTEGER NOT NULL,
    "dynamic_id" INTEGER NOT NULL,
    "completed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "dynamic_completions_pkey" PRIMARY KEY ("user_id","dynamic_id")
);

-- CreateTable
CREATE TABLE "company_follows" (
    "user_id" INTEGER NOT NULL,
    "company_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_follows_pkey" PRIMARY KEY ("user_id","company_id")
);

-- CreateTable
CREATE TABLE "company_members" (
    "user_id" INTEGER NOT NULL,
    "company_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "company_members_pkey" PRIMARY KEY ("user_id","company_id")
);

-- CreateIndex
CREATE INDEX "production_companies_company_id_idx" ON "production_companies"("company_id");

-- CreateIndex
CREATE UNIQUE INDEX "persons_user_id_key" ON "persons"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_cognito_sub_key" ON "users"("cognito_sub");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "user_roles_role_idx" ON "user_roles"("role");

-- CreateIndex
CREATE INDEX "role_requests_status_created_at_idx" ON "role_requests"("status", "created_at");

-- CreateIndex
CREATE INDEX "role_requests_user_id_idx" ON "role_requests"("user_id");

-- CreateIndex
CREATE INDEX "follows_followee_id_idx" ON "follows"("followee_id");

-- CreateIndex
CREATE INDEX "lists_user_id_idx" ON "lists"("user_id");

-- CreateIndex
CREATE INDEX "list_items_production_id_idx" ON "list_items"("production_id");

-- CreateIndex
CREATE INDEX "diary_entries_user_sub_seen_at_idx" ON "diary_entries"("user_sub", "seen_at");

-- CreateIndex
CREATE INDEX "diary_entries_production_id_idx" ON "diary_entries"("production_id");

-- CreateIndex
CREATE INDEX "reviews_production_id_region_tag_idx" ON "reviews"("production_id", "region_tag");

-- CreateIndex
CREATE INDEX "reviews_user_sub_idx" ON "reviews"("user_sub");

-- CreateIndex
CREATE INDEX "reviews_diary_entry_id_idx" ON "reviews"("diary_entry_id");

-- CreateIndex
CREATE UNIQUE INDEX "review_categories_review_id_category_key" ON "review_categories"("review_id", "category");

-- CreateIndex
CREATE INDEX "review_likes_review_id_idx" ON "review_likes"("review_id");

-- CreateIndex
CREATE INDEX "review_reports_resolved_at_idx" ON "review_reports"("resolved_at");

-- CreateIndex
CREATE UNIQUE INDEX "review_reports_review_id_reporter_sub_key" ON "review_reports"("review_id", "reporter_sub");

-- CreateIndex
CREATE INDEX "daily_questions_language_idx" ON "daily_questions"("language");

-- CreateIndex
CREATE INDEX "daily_questions_created_by_idx" ON "daily_questions"("created_by");

-- CreateIndex
CREATE INDEX "daily_answers_question_id_answer_idx" ON "daily_answers"("question_id", "answer");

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

-- CreateIndex
CREATE INDEX "artist_recognitions_actor_user_id_sent_at_idx" ON "artist_recognitions"("actor_user_id", "sent_at");

-- CreateIndex
CREATE INDEX "artist_recognitions_fan_user_id_idx" ON "artist_recognitions"("fan_user_id");

-- CreateIndex
CREATE INDEX "engagement_dynamics_production_id_status_idx" ON "engagement_dynamics"("production_id", "status");

-- CreateIndex
CREATE INDEX "dynamic_completions_dynamic_id_idx" ON "dynamic_completions"("dynamic_id");

-- CreateIndex
CREATE INDEX "company_follows_company_id_idx" ON "company_follows"("company_id");

-- CreateIndex
CREATE INDEX "company_members_company_id_idx" ON "company_members"("company_id");

-- AddForeignKey
ALTER TABLE "productions" ADD CONSTRAINT "productions_play_id_fkey" FOREIGN KEY ("play_id") REFERENCES "plays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productions" ADD CONSTRAINT "productions_theater_id_fkey" FOREIGN KEY ("theater_id") REFERENCES "theaters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_companies" ADD CONSTRAINT "production_companies_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_companies" ADD CONSTRAINT "production_companies_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "persons" ADD CONSTRAINT "persons_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_persons" ADD CONSTRAINT "production_persons_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_persons" ADD CONSTRAINT "production_persons_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_requests" ADD CONSTRAINT "role_requests_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_requests" ADD CONSTRAINT "role_requests_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follows" ADD CONSTRAINT "follows_follower_id_fkey" FOREIGN KEY ("follower_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "follows" ADD CONSTRAINT "follows_followee_id_fkey" FOREIGN KEY ("followee_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lists" ADD CONSTRAINT "lists_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_list_id_fkey" FOREIGN KEY ("list_id") REFERENCES "lists"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "list_items" ADD CONSTRAINT "list_items_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "diary_entries" ADD CONSTRAINT "diary_entries_theater_id_fkey" FOREIGN KEY ("theater_id") REFERENCES "theaters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_diary_entry_id_fkey" FOREIGN KEY ("diary_entry_id") REFERENCES "diary_entries"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_categories" ADD CONSTRAINT "review_categories_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_likes" ADD CONSTRAINT "review_likes_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_reports" ADD CONSTRAINT "review_reports_review_id_fkey" FOREIGN KEY ("review_id") REFERENCES "reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_questions" ADD CONSTRAINT "daily_questions_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_answers" ADD CONSTRAINT "daily_answers_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_answers" ADD CONSTRAINT "daily_answers_question_id_fkey" FOREIGN KEY ("question_id") REFERENCES "daily_questions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "streaks" ADD CONSTRAINT "streaks_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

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

-- AddForeignKey
ALTER TABLE "artist_recognitions" ADD CONSTRAINT "artist_recognitions_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_recognitions" ADD CONSTRAINT "artist_recognitions_fan_user_id_fkey" FOREIGN KEY ("fan_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "engagement_dynamics" ADD CONSTRAINT "engagement_dynamics_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "engagement_dynamics" ADD CONSTRAINT "engagement_dynamics_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "engagement_dynamics" ADD CONSTRAINT "engagement_dynamics_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_completions" ADD CONSTRAINT "dynamic_completions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dynamic_completions" ADD CONSTRAINT "dynamic_completions_dynamic_id_fkey" FOREIGN KEY ("dynamic_id") REFERENCES "engagement_dynamics"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_follows" ADD CONSTRAINT "company_follows_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_follows" ADD CONSTRAINT "company_follows_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CheckConstraints (not expressible in the Prisma schema)
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_overall_score_range" CHECK ("overall_score" IS NULL OR ("overall_score" >= 0.5 AND "overall_score" <= 5));
ALTER TABLE "review_categories" ADD CONSTRAINT "review_categories_score_range" CHECK ("score" IS NULL OR ("score" BETWEEN 1 AND 5));
ALTER TABLE "follows" ADD CONSTRAINT "follows_no_self_follow" CHECK ("follower_id" <> "followee_id");
-- ===== Part 2: server-only access =====
-- Every Palco table is read and written only by the Next.js server code, through
-- Prisma as the admin role (src/lib/prisma.ts), which row level security does not
-- filter. The browser never calls the Data API for these tables, so `anon` and
-- `authenticated` get no grants, and RLS is on with no policies: if a grant is
-- ever added by mistake, the Data API still returns no rows.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('revoke all on table public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
-- ===== Part 3: seed data =====
-- --- seed_daily_questions ---
-- Seed: 100 daily questions (50 es, 50 en). Trivia rows have correct_answer; opinion rows have NULL.
-- `play_date` from the source sheet maps to `date_creation` (renamed in earlier migrations).
-- `id` is omitted so the table sequence assigns it. created_by = users.id 1 when that user exists, otherwise NULL (the FK would fail on a fresh database).
INSERT INTO "daily_questions" ("date_creation", "options", "correct_answer", "language", "question", "created_by") VALUES
('2026-12-17', $j$[{"key":"a","label":"Arcelia Ramírez"},{"key":"b","label":"Regina Blandón"},{"key":"c","label":"Fernanda Castillo"}]$j$::jsonb, 'b', 'es', '¿Qué actriz protagonizó el exitoso monólogo Prima Facie, ganador a Mejor Obra en los Premios del Público Cartelera de Teatro 2026?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"La niña, la barca y el canario"},{"key":"b","label":"La cumbia del pantano"},{"key":"c","label":"El mar es un pixel"}]$j$::jsonb, 'a', 'es', '¿Qué obra de la dramaturga Maribel Carrasco ganó el Premio del Público Cartelera de Teatro 2026 a Mejor Dramaturgia?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Mauricio García Lozano"},{"key":"b","label":"Cristian Magaloni"},{"key":"c","label":"Alonso Íñiguez"}]$j$::jsonb, 'b', 'es', '¿Quién dirigió el montaje de Anatomía de un suicidio, ganador a Obra del Año en los 30° Premios ACPT (2025)?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Django con la soga al cuello"},{"key":"b","label":"Los perros"},{"key":"c","label":"Fin de partida"}]$j$::jsonb, 'a', 'es', '¿Qué producción ganó a Mejor Obra de Teatro en la edición 2024 de los Premios Metropolitanos de Teatro (Los Metro)?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Vicky Araico"},{"key":"b","label":"Diana Sedano"},{"key":"c","label":"Majo Pérez"}]$j$::jsonb, 'a', 'es', '¿Qué actriz interpretó y coescribió el unipersonal Hasta encontrarte (junto con Nir Paldi), ganador a Mejor Dramaturgia en los Premios Cartelera 2025?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Aurora Cano"},{"key":"b","label":"Sabina Berman"},{"key":"c","label":"Valentina Sierra"}]$j$::jsonb, 'a', 'es', '¿Quién dirigió y adaptó la versión de Los empeños de una casa (junto con la Compañía Nacional de Teatro) que arrasó en los Premios Metro 2024?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Camila Villegas"},{"key":"b","label":"Valeria Loera"},{"key":"c","label":"Paola Izquierdo"}]$j$::jsonb, 'b', 'es', '¿Qué dramaturga mexicana ganó los Premios del Público Cartelera 2024 en la categoría de Mejor Dramaturgia por ¡Violencia!?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"ZM, un nuevo musical"},{"key":"b","label":"Siete veces adiós"},{"key":"c","label":"Comala, Comala"}]$j$::jsonb, 'b', 'es', '¿Qué musical mexicano creado por Alan Estrada, Jannette Chao, Vince Miranda y Salvador Suárez ganó por su música original en los Premios Metro 2022?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Junio en el 93"},{"key":"b","label":"Jacinto y Nicolasa"},{"key":"c","label":"Tebas Land"}]$j$::jsonb, 'a', 'es', '¿Qué obra del dramaturgo Luis Mario Moncada ganó a Mejor Obra de Teatro y Mejor Dramaturgia Mexicana en los Premios Metro 2022?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Daniel Giménez Cacho"},{"key":"b","label":"Juan Carlos Colombo"},{"key":"c","label":"Luis de Tavira"}]$j$::jsonb, 'c', 'es', '¿Qué primer actor ganó el Premio del Público Cartelera 2024 a Mejor Actor por su interpretación en El Padre?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Majo Pérez"},{"key":"b","label":"Paula Watson"},{"key":"c","label":"Ana González Bello"}]$j$::jsonb, 'a', 'es', '¿Qué actriz ganó en los Premios del Público Cartelera 2023 por su papel protagónico en la obra Indecente?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Teatro Telcel"},{"key":"b","label":"Teatro de los Insurgentes"},{"key":"c","label":"Centro Cultural Teatro I"}]$j$::jsonb, 'b', 'es', '¿Qué teatro emblemático de la Ciudad de México ha presentado en su escenario la puesta en escena de Buena Vista Social Club, El Musical en 2026?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Emilio Schoning"},{"key":"b","label":"Andrés Elvira"},{"key":"c","label":"Roberto Beck"}]$j$::jsonb, 'a', 'es', '¿Qué actor protagonizó la obra Equus y se llevó el Premio del Público Cartelera 2026 a Mejor Actor?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Asesinato para dos"},{"key":"b","label":"Urinetown"},{"key":"c","label":"Ride the Cyclone"}]$j$::jsonb, 'a', 'es', '¿Qué comedia musical protagonizada por Aldo Guerra ganó a Mejor Obra en los Premios del Público Cartelera 2025?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Django con la soga al cuello"},{"key":"b","label":"Alphonse"},{"key":"c","label":"Pedro y Julián"}]$j$::jsonb, 'a', 'es', '¿Qué obra de Teatro UNAM, Por Piedad Teatro y The Play Company utiliza títeres, miniaturas y cámaras en vivo para contar la historia de un dramaturgo y su personaje depresivo?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Préndeme, el musical"},{"key":"b","label":"ZM, un nuevo musical"},{"key":"c","label":"Sweeney Todd"}]$j$::jsonb, 'b', 'es', '¿Qué musical de terror y comedia dirigido por Miguel Septién ganó a Mejor Obra de Teatro Musical en los Premios Metro 2024?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"El invencible verano de Liliana"},{"key":"b","label":"Antígona González"},{"key":"c","label":"La mujer que cayó del cielo"}]$j$::jsonb, 'a', 'es', '¿Qué obra basada en el libro de Cristina Rivera Garza se ha presentado en el Teatro del Bosque Julio Castillo?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Diana Sedano"},{"key":"b","label":"Paula Watson"},{"key":"c","label":"Laura Almela"}]$j$::jsonb, 'b', 'es', '¿Qué actriz ganó en los Premios Metro 2024 a Mejor Actuación Femenina Principal en una Obra por Los perros?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Por temor a que cantemos libres"},{"key":"b","label":"Benda´muxe´ / Mi hermana Muxe"},{"key":"c","label":"Zoocabaret"}]$j$::jsonb, 'b', 'es', '¿Qué espectáculo de cabaret ganó en esa categoría en los Premios Metro 2024?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Camila Villegas"},{"key":"b","label":"Mariana Giménez"},{"key":"c","label":"Gabriela Guraieb"}]$j$::jsonb, 'a', 'es', '¿Qué dramaturga escribió Jacinto y Nicolasa, obra ganadora a Dramaturgia Mexicana en los Premios Metro 2024?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Yo soy mi propia esposa es un monólogo interpretado exclusivamente por actores masculinos (Mario Iván Martínez / Alejandro Calva)"},{"key":"b","label":"Margarita Sanz"},{"key":"c","label":"Julieta Egurrola"}]$j$::jsonb, 'a', 'es', '¿Qué actriz interpretó el papel de Charlotte en la nueva temporada en el Foro Lucerna de Yo soy mi propia esposa (alternando o compartiendo temporada con Mario Iván Martínez y Alejandro Calva)?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Puerto deseo"},{"key":"b","label":"La señora de la radio"},{"key":"c","label":"Vanora Druk"}]$j$::jsonb, 'a', 'es', '¿Qué obra escrita por Mariana Giménez y Gabriela Guraieb ganó a Dramaturgia Mexicana en los Premios ACPT 2025?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Adrián Ladrón"},{"key":"b","label":"Mario Iván Martínez"},{"key":"c","label":"Ignacio Riva Palacio"}]$j$::jsonb, 'b', 'es', '¿Qué director y actor interpretó Diario de un loco, montaje ganador a Mejor Espectáculo Unipersonal en los Premios Metro 2024?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"FITU (Festival Internacional de Teatro Universitario)"},{"key":"b","label":"Cervantino"},{"key":"c","label":"Dramafest"}]$j$::jsonb, 'a', 'es', '¿En qué festival teatral universitario gratuito de la UNAM, que en septiembre de 2026 celebró su 33ª edición, se presentan montajes nacionales e internacionales?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"La danza que sueña la tortuga"},{"key":"b","label":"Algodón de azúcar"},{"key":"c","label":"Dentro del bosque"}]$j$::jsonb, 'a', 'es', '¿Qué puesta en escena ganó a Mejor Diseño de Arte en los Premios del Público Cartelera de Teatro 2026?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Drama intenso que te haga reflexionar y salir con un nudo en la garganta."},{"key":"b","label":"Comedia o farsa para reír a carcajadas y desconectar."},{"key":"c","label":"Teatro musical, con grandes números de canto y baile."}]$j$::jsonb, NULL, 'es', '¿Qué género teatral te atrapa más?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"En las primeras filas, para ver cada gesto, respiración y detalle del sudor de los actores."},{"key":"b","label":"Al centro de la sala, para tener el equilibrio perfecto entre imagen y sonido."},{"key":"c","label":"En un palco o en la parte alta, para apreciar la puesta en escena y la coreografía completa."}]$j$::jsonb, NULL, 'es', '¿Dónde prefieres sentarte en la sala?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Un gran teatro clásico a la italiana, con butacas de terciopelo y telón rojo."},{"key":"b","label":"Un foro alternativo, íntimo o black box, donde el público casi se mezcla con la escena."},{"key":"c","label":"Teatro al aire libre, de calle o en espacios no convencionales (una casa, un museo, una plaza)."}]$j$::jsonb, NULL, 'es', '¿Qué tipo de espacio teatral disfrutas más?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Un monólogo o unipersonal poderoso que sostenga toda la historia en un solo intérprete."},{"key":"b","label":"Una obra de cámara con un elenco pequeño (2 a 4 actores) y diálogos ágiles."},{"key":"c","label":"Una superproducción con un gran elenco, cambios de escenografía y orquesta en vivo."}]$j$::jsonb, NULL, 'es', '¿Qué formato de obra prefieres ver un viernes por la noche?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"¡Me encanta! Me gusta sentir que soy parte de la historia."},{"key":"b","label":"Está bien mientras no me saquen al escenario ni me hagan hablar."},{"key":"c","label":"Prefiero mantener la cuarta pared intacta y solo observar cómodamente."}]$j$::jsonb, NULL, 'es', '¿Qué te parece el teatro interactivo (donde rompen la cuarta pared o te invitan a participar)?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"La escenografía y el vestuario (realistas, de época o muy elaborados)."},{"key":"b","label":"El diseño de iluminación y sonido (atmósferas, sombras, música incidental)."},{"key":"c","label":"El uso de multimedia, proyecciones, cámaras en vivo o títeres."}]$j$::jsonb, NULL, 'es', '¿Qué elemento técnico te impresiona más en una puesta en escena?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Clásica y poética (Shakespeare, Sor Juana, Lorca, Molière)."},{"key":"b","label":"Contemporánea, directa y con lenguaje cotidiano o crudo."},{"key":"c","label":"Experimental, fragmentada o de teatro del absurdo que te obligue a armar el rompecabezas."}]$j$::jsonb, NULL, 'es', '¿Cómo prefieres que sea la dramaturgia (el texto)?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Me fascinan, es increíble ver cómo un texto antiguo cobra nueva vida en el presente."},{"key":"b","label":"Depende de qué tan bien justificada esté la propuesta del director."},{"key":"c","label":"Prefiero las versiones fieles a la época y al texto original."}]$j$::jsonb, NULL, 'es', '¿Qué opinas de las adaptaciones modernas de obras clásicas?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Solo/a, para concentrarme al cien por ciento y vivir la experiencia a mi ritmo."},{"key":"b","label":"En pareja o con un amigo/a muy cercano que comparta mi gusto."},{"key":"c","label":"En grupo grande, para comentar la obra todos juntos al salir."}]$j$::jsonb, NULL, 'es', '¿Con quién prefieres ir al teatro?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Buscar un café o restaurante para debatir la obra durante horas."},{"key":"b","label":"Quedarme en silencio un rato procesando lo que acabo de ver."},{"key":"c","label":"Revisar las redes sociales de la obra, tomarme foto con el programa de mano o buscar al elenco en el lobby."}]$j$::jsonb, NULL, 'es', '¿Qué es lo que haces apenas termina la función y se encienden las luces?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Corta y contundente (de 50 a 75 minutos)."},{"key":"b","label":"El estándar clásico (alrededor de 90 a 105 minutos)."},{"key":"c","label":"No me importa si dura 2 o 3 horas mientras la historia me mantenga atrapado."}]$j$::jsonb, NULL, 'es', '¿Qué duración consideras ideal para una obra sin intermedio?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Me parece fascinante el vértigo de ver algo irrepetible creado en el momento."},{"key":"b","label":"Es divertido para pasar el rato, aunque prefiero las historias con estructura fija."},{"key":"c","label":"No es mucho lo mío; prefiero un texto ensayado y pulido."}]$j$::jsonb, NULL, 'es', '¿Cómo te sientes respecto al teatro de improvisación?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"La reputación de la compañía, del director o del dramaturgo."},{"key":"b","label":"Que actúe un intérprete que admiro mucho."},{"key":"c","label":"Las recomendaciones de boca en boca o las buenas críticas en cartelera."}]$j$::jsonb, NULL, 'es', '¿Qué te motiva más a comprar un boleto?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Lo leo completo antes de que empiece la función y me lo llevo de recuerdo/colección."},{"key":"b","label":"Solo le echo un vistazo rápido al reparto y al equipo creativo."},{"key":"c","label":"Prefiero los programas digitales con código QR para no cargar papel."}]$j$::jsonb, NULL, 'es', '¿Qué haces con el programa de mano?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Un final cerrado y catártico donde todo queda resuelto."},{"key":"b","label":"Un final abierto o ambiguo que me deje pensando días enteros."},{"key":"c","label":"Un final feliz o esperanzador que me haga salir de buen humor."}]$j$::jsonb, NULL, 'es', '¿Qué tipo de final prefieres en una obra?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Muchísimo; creo que el teatro debe incomodar y ser un espejo de la sociedad."},{"key":"b","label":"Me gusta cuando se toca de forma sutil dentro de una buena historia personal."},{"key":"c","label":"Cuando voy al teatro prefiero entretenerme y olvidar un poco las noticias del mundo."}]$j$::jsonb, NULL, 'es', '¿Qué tanto te importa si una obra aborda temas políticos o de crítica social?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Que las canciones sean pegajosas y memorables, de las que tarareas al salir."},{"key":"b","label":"La potencia vocal y la ejecución técnica de los intérpretes."},{"key":"c","label":"Que las coreografías y el ensamble sean espectaculares."}]$j$::jsonb, NULL, 'es', 'En un musical, ¿qué te importa más?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Me encanta que haya músicos en escena acompañando la acción."},{"key":"b","label":"Prefiero una pista de sonido o diseño sonoro bien cuidado."},{"key":"c","label":"Me gusta el silencio absoluto y que las voces de los actores llenen el espacio."}]$j$::jsonb, NULL, 'es', '¿Qué prefieres respecto a la música en vivo en obras que NO son musicales?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Lo agradezco para estirar las piernas, ir al baño y comentar el primer acto."},{"key":"b","label":"No me molesta, aunque a veces me saca un poco del ritmo de la historia."},{"key":"c","label":"Prefiero obras de corrido sin intermedio para no perder la inmersión."}]$j$::jsonb, NULL, 'es', '¿Cuál es tu actitud ante el intermedio?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Minimalista: un actor, una silla, una luz y el poder de la imaginación."},{"key":"b","label":"Barroco o recargado: lleno de colores, texturas, utilería y estímulos visuales."},{"key":"c","label":"Estilizado o poético: con formas abstractas, telas, agua, arena o juegos de sombras."}]$j$::jsonb, NULL, 'es', '¿Qué tipo de teatro disfrutas más por su tono visual?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Sí, me encanta el humor irreverente, la música y la crítica mordaz."},{"key":"b","label":"Solo de vez en cuando, si el tema me interesa."},{"key":"c","label":"Prefiero otros géneros menos sarcásticos."}]$j$::jsonb, NULL, 'es', '¿Te gusta el teatro de cabaret o la sátira?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Sí, leo reseñas, entrevistas con el director y todo lo que encuentre."},{"key":"b","label":"Solo leo una sinopsis muy breve para saber de qué trata."},{"key":"c","label":"Prefiero ir completamente a ciegas y dejarme sorprender."}]$j$::jsonb, NULL, 'es', '¿Sueles leer la sinopsis o investigar sobre la obra antes de ir?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Me quedo hasta el final por respeto al trabajo escénico (y para poder opinar con fundamento)."},{"key":"b","label":"Trato de enfocarme en algún aspecto técnico (la luz, el vestuario o un actor en particular) para rescatar algo."},{"key":"c","label":"Si hay intermedio y de verdad no la estoy soportando, considero retirarme discretamente."}]$j$::jsonb, NULL, 'es', '¿Qué haces si una obra no te está gustando nada a mitad de la función?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Dramas familiares y relaciones humanas cotidianas."},{"key":"b","label":"Historias de misterio, suspenso o thriller psicológico."},{"key":"c","label":"Relatos fantásticos, míticos o históricos que me transporten a otro universo."}]$j$::jsonb, NULL, 'es', '¿Qué tipo de historia te conecta emocionalmente con mayor facilidad?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Con una ovación de pie inmediata, gritos de \"¡bravo!\" y aplausos fuertes."},{"key":"b","label":"Con un aplauso largo, cálido y respetuoso desde mi asiento."},{"key":"c","label":"Recomendándola insistentemente a todo el mundo y volviéndola a ver antes de que termine la temporada."}]$j$::jsonb, NULL, 'es', 'Al final de una función que te fascinó, ¿cómo expresas tu emoción?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Giant"},{"key":"b","label":"Liberation"},{"key":"c","label":"Little Bear Ridge Road"}]$j$::jsonb, 'b', 'en', 'Which play by Bess Wohl won the 2026 Tony Award for Best Play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Margie"},{"key":"b","label":"Lizzie"},{"key":"c","label":"Agnes"}]$j$::jsonb, 'b', 'en', 'In the 2026 Tony-winning Best Play Liberation, what is the name of the character played by Tony nominee Susannah Flood?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Nathan Lane"},{"key":"b","label":"Mark Strong"},{"key":"c","label":"John Lithgow"}]$j$::jsonb, 'c', 'en', 'Which actor won the 2026 Tony Award for Best Leading Actor in a Play for portraying Roald Dahl in Giant?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Oedipus"},{"key":"b","label":"Death of a Salesman"},{"key":"c","label":"Fallen Angels"}]$j$::jsonb, 'b', 'en', 'Which 2026 revival won the most Tony Awards of the night (6 wins), including Best Revival of a Play and Best Direction of a Play for Joe Mantello?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Lesley Manville"},{"key":"b","label":"Carrie Coon"},{"key":"c","label":"Kelli O'Hara"}]$j$::jsonb, 'a', 'en', 'Who won the 2026 Tony Award for Best Leading Actress in a Play for portraying Jocasta in Robert Icke''s Oedipus?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Laurie Metcalf"},{"key":"b","label":"June Squibb"},{"key":"c","label":"Aya Cash"}]$j$::jsonb, 'a', 'en', 'In the 2026 Best Revival of a Play Death of a Salesman, which actress won the Tony for Best Featured Actress as Linda Loman?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"John Proctor is the Villain"},{"key":"b","label":"Purpose"},{"key":"c","label":"Appropriate"}]$j$::jsonb, 'b', 'en', 'Which Branden Jacobs-Jenkins family drama won the 2025 Tony Award for Best Play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Jasper"},{"key":"b","label":"Vance"},{"key":"c","label":"Younger"}]$j$::jsonb, 'a', 'en', 'In Purpose (2025 Best Play), what is the surname of the influential Illinois family of civil rights leaders, pastors, and congressmen at the center of the story?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Solomon"},{"key":"b","label":"Nazareth"},{"key":"c","label":"Aziza"}]$j$::jsonb, 'b', 'en', 'In Purpose (2025), what is the name of the youngest son who returns home with an uninvited friend, sparking a family reckoning?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Kara Young"},{"key":"b","label":"LaTanya Richardson Jackson"},{"key":"c","label":"Audra McDonald"}]$j$::jsonb, 'a', 'en', 'Which actress starred in Purpose and took home a Tony nomination for Best Featured Actress in a Play (after previously winning for Purlie Victorious)?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Prayer for the French Republic"},{"key":"b","label":"Stereophonic"},{"key":"c","label":"Jaja's African Hair Braiding"}]$j$::jsonb, 'b', 'en', 'Which David Adjmi play about a 1970s rock band recording an album won the 2024 Tony Award for Best Play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Will Brill"},{"key":"b","label":"Eli Gelb"},{"key":"c","label":"Tom Pecinka"}]$j$::jsonb, 'a', 'en', 'Which Stereophonic actor won the 2024 Tony Award for Best Featured Actor in a Play for his role as the band''s conflicted audio engineer, Grover?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Appropriate"},{"key":"b","label":"An Enemy of the People"},{"key":"c","label":"Purlie Victorious"}]$j$::jsonb, 'a', 'en', 'In 2024, which play by Branden Jacobs-Jenkins won the Tony for Best Revival of a Play, starring Sarah Paulson?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Kieran Culkin"},{"key":"b","label":"Jeremy Strong"},{"key":"c","label":"Brian Cox"}]$j$::jsonb, 'b', 'en', 'Which Succession star won the 2024 Tony Award for Best Leading Actor in a Play for his performance in An Enemy of the People?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Fat Ham"},{"key":"b","label":"Leopoldstadt"},{"key":"c","label":"Between Riverside and Crazy"}]$j$::jsonb, 'b', 'en', 'Which sweeping Tom Stoppard drama tracing a Jewish family in Vienna across generations won the 2023 Tony Award for Best Play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Merz"},{"key":"b","label":"Lehman"},{"key":"c","label":"Glass"}]$j$::jsonb, 'a', 'en', 'In Leopoldstadt (2023), what is the name of the Viennese Jewish family at the center of the play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Jessica Chastain"},{"key":"b","label":"Jodie Comer"},{"key":"c","label":"Audra McDonald"}]$j$::jsonb, 'b', 'en', 'Which actress won the 2023 Tony Award for Best Leading Actress in a Play for her tour-de-force solo performance as Tessa Ensler in Prima Facie?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Brandon Uranowitz"},{"key":"b","label":"Sean Hayes"},{"key":"c","label":"Stephen McKinley Henderson"}]$j$::jsonb, 'a', 'en', 'Which actor won the 2023 Tony Award for Best Featured Actor in a Play for playing Leo in Leopoldstadt?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Wendell Pierce"},{"key":"b","label":"Corey Hawkins"},{"key":"c","label":"Sean Hayes"}]$j$::jsonb, 'c', 'en', 'Which actor won the 2023 Tony Award for Best Leading Actor in a Play for portraying pianist Oscar Levant in Good Night, Oscar?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"The Minutes"},{"key":"b","label":"The Lehman Trilogy"},{"key":"c","label":"Clyde's"}]$j$::jsonb, 'b', 'en', 'Which three-hour epic tracing 160 years of the Lehman Brothers dynasty won the 2022 Tony Award for Best Play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"3 actors"},{"key":"b","label":"5 actors"},{"key":"c","label":"7 actors"}]$j$::jsonb, 'a', 'en', 'In the 2022 Best Play The Lehman Trilogy, how many actors play all the roles—including the three founding brothers (Henry, Emanuel, and Mayer Lehman) and their descendants?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Adam Godley"},{"key":"b","label":"Adrian Lester"},{"key":"c","label":"Simon Russell Beale"}]$j$::jsonb, 'c', 'en', 'Which The Lehman Trilogy star won the 2022 Tony Award for Best Leading Actor in a Play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Phylicia Rashad"},{"key":"b","label":"Deirdre O'Connell"},{"key":"c","label":"Phylicia Rashad (won for Skeleton Crew as Faye)"}]$j$::jsonb, 'c', 'en', 'Which actress won the 2022 Tony Award for Best Featured Actress in a Play for portraying the legendary blues singer in Trouble in Mind?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Slave Play"},{"key":"b","label":"The Inheritance"},{"key":"c","label":"The Sound Inside"}]$j$::jsonb, 'b', 'en', 'Which two-part play by Matthew López, inspired by E.M. Forster''s Howards End, won the 2020/2021 Tony Award for Best Play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Andrew Burnap"},{"key":"b","label":"Kyle Soller"},{"key":"c","label":"John Benjamin Hickey"}]$j$::jsonb, 'a', 'en', 'Which The Inheritance actor won the 2020/2021 Tony Award for Best Leading Actor in a Play for portraying Toby Darling?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Intense drama that makes you reflect and leaves you with a lump in your throat."},{"key":"b","label":"Comedy or farce to laugh out loud and disconnect."},{"key":"c","label":"Musical theater, with big singing and dancing numbers."}]$j$::jsonb, NULL, 'en', 'Which theater genre hooks you the most?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"In the front rows, to see every gesture, breath, and bead of sweat on the actors."},{"key":"b","label":"In the center of the house, for the perfect balance between sight and sound."},{"key":"c","label":"In a box or upper balcony, to appreciate the full staging and choreography."}]$j$::jsonb, NULL, 'en', 'Where do you prefer to sit in the theater?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"A grand classic proscenium theater, with velvet seats and a red curtain."},{"key":"b","label":"An alternative, intimate, or black box venue, where the audience almost blends into the stage."},{"key":"c","label":"Outdoor, street, or site-specific theater in unconventional spaces (a house, a museum, a plaza)."}]$j$::jsonb, NULL, 'en', 'What type of theater space do you enjoy the most?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"A powerful monologue or solo show carried entirely by one performer."},{"key":"b","label":"A chamber play with a small cast (2 to 4 actors) and sharp dialogue."},{"key":"c","label":"A blockbuster production with a large cast, set changes, and a live orchestra."}]$j$::jsonb, NULL, 'en', 'What format of show do you prefer to see on a Friday night?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"I love it! I like feeling like I am part of the story."},{"key":"b","label":"It's fine as long as they don't bring me onstage or make me speak."},{"key":"c","label":"I prefer keeping the fourth wall intact and just observing comfortably."}]$j$::jsonb, NULL, 'en', 'How do you feel about interactive theater (where they break the fourth wall or invite you to participate)?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Set design and costumes (realistic, period, or highly elaborate)."},{"key":"b","label":"Lighting and sound design (atmospheres, shadows, incidental music)."},{"key":"c","label":"Use of multimedia, projections, live cameras, or puppetry."}]$j$::jsonb, NULL, 'en', 'Which technical element impresses you the most in a staging?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Classic and poetic (Shakespeare, Sor Juana, Lorca, Molière)."},{"key":"b","label":"Contemporary, direct, and with everyday or raw language."},{"key":"c","label":"Experimental, fragmented, or theater of the absurd that makes you piece the puzzle together."}]$j$::jsonb, NULL, 'en', 'How do you prefer the playwriting (the text) to be?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"I love them—it's amazing to see an old text come to life in the present."},{"key":"b","label":"It depends on how well justified the director's vision is."},{"key":"c","label":"I prefer versions that stay faithful to the original period and text."}]$j$::jsonb, NULL, 'en', 'What do you think of modern adaptations of classic plays?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Alone, to focus completely and experience it at my own pace."},{"key":"b","label":"With a partner or close friend who shares my taste."},{"key":"c","label":"In a big group, to talk about the show together afterward."}]$j$::jsonb, NULL, 'en', 'Who do you prefer to go to the theater with?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Find a café or restaurant to debate the play for hours."},{"key":"b","label":"Stay quiet for a while processing what I just saw."},{"key":"c","label":"Check the show's social media, take a photo with the playbill, or look for the cast in the lobby."}]$j$::jsonb, NULL, 'en', 'What do you do right after the show ends and the house lights come up?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Short and punchy (50 to 75 minutes)."},{"key":"b","label":"The classic standard (around 90 to 105 minutes)."},{"key":"c","label":"I don't mind if it lasts 2 or 3 hours as long as the story keeps me hooked."}]$j$::jsonb, NULL, 'en', 'What do you consider the ideal runtime for a play without an intermission?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"I find the thrill of watching something unrepeatable created in the moment fascinating."},{"key":"b","label":"It's fun to pass the time, though I prefer stories with a fixed structure."},{"key":"c","label":"It's not really my thing; I prefer a rehearsed and polished script."}]$j$::jsonb, NULL, 'en', 'How do you feel about improv theater?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"The reputation of the company, director, or playwright."},{"key":"b","label":"That a performer I really admire is in the cast."},{"key":"c","label":"Word-of-mouth recommendations or great reviews."}]$j$::jsonb, NULL, 'en', 'What motivates you the most to buy a ticket?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"I read it cover to cover before the show starts and keep it as a souvenir/collectible."},{"key":"b","label":"I just glance quickly at the cast and creative team."},{"key":"c","label":"I prefer digital programs with a QR code so I don't have to carry paper."}]$j$::jsonb, NULL, 'en', 'What do you do with the playbill or program?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"A closed, cathartic ending where everything is resolved."},{"key":"b","label":"An open or ambiguous ending that leaves me thinking for days."},{"key":"c","label":"A happy or hopeful ending that leaves me in a good mood."}]$j$::jsonb, NULL, 'en', 'What kind of ending do you prefer in a play?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Very much; I believe theater should provoke discomfort and reflect society."},{"key":"b","label":"I like it when it's woven subtly into a good personal story."},{"key":"c","label":"When I go to the theater, I prefer to be entertained and forget the news for a bit."}]$j$::jsonb, NULL, 'en', 'How much do you care if a play tackles political themes or social commentary?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"That the songs are catchy and memorable—the kind you hum on the way out."},{"key":"b","label":"The vocal power and technical execution of the performers."},{"key":"c","label":"That the choreography and ensemble numbers are spectacular."}]$j$::jsonb, NULL, 'en', 'In a musical, what matters most to you?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"I love having musicians onstage accompanying the action."},{"key":"b","label":"I prefer a well-crafted backing track or sound design."},{"key":"c","label":"I like total silence so the actors' voices fill the space."}]$j$::jsonb, NULL, 'en', 'What do you prefer regarding live music in non-musical plays?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"I appreciate it to stretch my legs, use the restroom, and discuss the first act."},{"key":"b","label":"I don't mind it, though sometimes it pulls me out of the story's rhythm."},{"key":"c","label":"I prefer straight-through shows with no intermission so I don't lose immersion."}]$j$::jsonb, NULL, 'en', 'What is your attitude toward intermissions?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Minimalist: one actor, one chair, one light, and the power of imagination."},{"key":"b","label":"Baroque or lavish: full of colors, textures, props, and visual stimulation."},{"key":"c","label":"Stylized or poetic: with abstract shapes, fabrics, water, sand, or shadow play."}]$j$::jsonb, NULL, 'en', 'What visual style of theater do you enjoy the most?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Yes, I love irreverent humor, music, and biting satire."},{"key":"b","label":"Only occasionally, if the topic interests me."},{"key":"c","label":"I prefer other, less sarcastic genres."}]$j$::jsonb, NULL, 'en', 'Do you like cabaret theater or satire?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Yes, I read reviews, director interviews, and everything I can find."},{"key":"b","label":"I only read a very brief synopsis to know what it's about."},{"key":"c","label":"I prefer going in completely blind and letting myself be surprised."}]$j$::jsonb, NULL, 'en', 'Do you usually read the synopsis or research a play before going?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"I stay until the end out of respect for the performers (and so I can form a fair opinion)."},{"key":"b","label":"I try to focus on a technical element (lighting, costumes, or one actor) to appreciate something."},{"key":"c","label":"If there's an intermission and I truly can't stand it, I consider leaving discreetly."}]$j$::jsonb, NULL, 'en', 'What do you do if you''re really not enjoying a play halfway through?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"Family dramas and everyday human relationships."},{"key":"b","label":"Mystery, suspense, or psychological thriller stories."},{"key":"c","label":"Fantastic, mythical, or historical tales that transport me to another world."}]$j$::jsonb, NULL, 'en', 'What type of story connects with you emotionally the easiest?', (SELECT "id" FROM "users" WHERE "id" = 1)),
('2026-12-17', $j$[{"key":"a","label":"With an immediate standing ovation, shouts of 'bravo!', and loud applause."},{"key":"b","label":"With long, warm, respectful applause from my seat."},{"key":"c","label":"By enthusiastically recommending it to everyone and going back to see it before it closes."}]$j$::jsonb, NULL, 'en', 'At the end of a show that blew you away, how do you express your excitement?', (SELECT "id" FROM "users" WHERE "id" = 1));
-- --- seed_theaters_mexico ---
-- Seed de teatros en México
-- is_alternative_venue = TRUE si la capacidad es menor a 100 personas.
-- Idempotente: omite filas cuyo (name, city) ya exista en "theaters".

INSERT INTO "theaters" ("name", "city", "country", "is_alternative_venue")
SELECT v.name, v.city, v.country, v.is_alternative_venue
FROM (VALUES
    ('Palacio de Bellas Artes', 'Ciudad de México', 'México', FALSE),
    ('Teatro de los Insurgentes', 'Ciudad de México', 'México', FALSE),
    ('Teatro Telcel', 'Ciudad de México', 'México', FALSE),
    ('Centro Cultural Teatro I', 'Ciudad de México', 'México', FALSE),
    ('Centro Cultural Teatro II', 'Ciudad de México', 'México', FALSE),
    ('Teatro del Bosque Julio Castillo', 'Ciudad de México', 'México', FALSE),
    ('Teatro de la Ciudad Esperanza Iris', 'Ciudad de México', 'México', FALSE),
    ('Teatro Juan Ruiz de Alarcón', 'Ciudad de México', 'México', FALSE),
    ('Teatro Hidalgo', 'Ciudad de México', 'México', FALSE),
    ('Teatro San Rafael', 'Ciudad de México', 'México', FALSE),
    ('Teatro Libanés', 'Ciudad de México', 'México', FALSE),
    ('Teatro Xola Julio Prieto', 'Ciudad de México', 'México', FALSE),
    ('Teatro Milán', 'Ciudad de México', 'México', FALSE),
    ('Teatro Galeón Abraham Oceransky', 'Ciudad de México', 'México', FALSE),
    ('Teatro Orientación Luisa Josefina Hernández', 'Ciudad de México', 'México', FALSE),
    ('Teatro Jiménez Rueda', 'Ciudad de México', 'México', FALSE),
    ('Teatro Helénico', 'Ciudad de México', 'México', FALSE),
    ('Teatro López Tarso', 'Ciudad de México', 'México', FALSE),
    ('Teatro Rafael Solana', 'Ciudad de México', 'México', FALSE),
    ('Teatro Aldama', 'Ciudad de México', 'México', FALSE),
    ('Teatro Ofelia', 'Ciudad de México', 'México', FALSE),
    ('Teatro Manolo Fábregas', 'Ciudad de México', 'México', FALSE),
    ('Teatro Virginia Fábregas', 'Ciudad de México', 'México', FALSE),
    ('Teatro Silvia Pinal', 'Ciudad de México', 'México', FALSE),
    ('Teatro Wilberto Cantón', 'Ciudad de México', 'México', FALSE),
    ('Teatro Nextel', 'Ciudad de México', 'México', FALSE),
    ('Teatro Diego Rivera', 'Ciudad de México', 'México', FALSE),
    ('Teatro Benito Juárez', 'Ciudad de México', 'México', FALSE),
    ('Teatro Sergio Magaña', 'Ciudad de México', 'México', FALSE),
    ('Teatro Varsovia', 'Ciudad de México', 'México', FALSE),
    ('Teatro Royal Pedregal', 'Ciudad de México', 'México', FALSE),
    ('Teatro Ramiro Jiménez', 'Ciudad de México', 'México', FALSE),
    ('Teatro Centenario Coyoacán', 'Ciudad de México', 'México', FALSE),
    ('Teatro Julio Jiménez Rueda', 'Ciudad de México', 'México', FALSE),
    ('Teatro de las Artes (CENART)', 'Ciudad de México', 'México', FALSE),
    ('Teatro Salvador Novo', 'Ciudad de México', 'México', FALSE),
    ('Teatro El Granero Xavier Rojas', 'Ciudad de México', 'México', FALSE),
    ('Teatro Santa Catarina', 'Ciudad de México', 'México', FALSE),
    ('Teatro Julio Prieto', 'Ciudad de México', 'México', FALSE),
    ('Teatro Fernando Soler', 'Ciudad de México', 'México', FALSE),
    ('Foro Lucerna', 'Ciudad de México', 'México', TRUE),
    ('Foro Shakespeare', 'Ciudad de México', 'México', TRUE),
    ('La Capilla (Teatro La Capilla)', 'Ciudad de México', 'México', TRUE),
    ('Foro La Gruta', 'Ciudad de México', 'México', TRUE),
    ('Foro Sor Juana Inés de la Cruz', 'Ciudad de México', 'México', TRUE),
    ('Foro A Poco No', 'Ciudad de México', 'México', TRUE),
    ('El Vicio Teatro Bar', 'Ciudad de México', 'México', TRUE),
    ('Foro Bellescene', 'Ciudad de México', 'México', TRUE),
    ('La Teatrería', 'Ciudad de México', 'México', TRUE),
    ('Foro Kontrabando', 'Ciudad de México', 'México', TRUE),
    ('Foro de las Artes Alternativo', 'Ciudad de México', 'México', TRUE),
    ('El Milagro (Teatro El Milagro)', 'Ciudad de México', 'México', TRUE),
    ('Foro Contigo América', 'Ciudad de México', 'México', TRUE),
    ('Un Teatro', 'Ciudad de México', 'México', TRUE),
    ('Foro 37', 'Ciudad de México', 'México', TRUE),
    ('Foro Carretera 45', 'Ciudad de México', 'México', TRUE),
    ('Círculo Teatral', 'Ciudad de México', 'México', TRUE),
    ('Teatro Degollado', 'Guadalajara', 'México', FALSE),
    ('Teatro Diana', 'Guadalajara', 'México', FALSE),
    ('Teatro Galerías', 'Guadalajara', 'México', FALSE),
    ('Teatro Experimental de Jalisco', 'Guadalajara', 'México', FALSE),
    ('Teatro Jaime Torres Bodet', 'Guadalajara', 'México', FALSE),
    ('Teatro Alarife Martín Casillas', 'Guadalajara', 'México', FALSE),
    ('Teatro Vivian Blumenthal', 'Guadalajara', 'México', FALSE),
    ('Foro de Arte y Cultura', 'Guadalajara', 'México', FALSE),
    ('Teatro María Teresa', 'Guadalajara', 'México', FALSE),
    ('Foro Periplo', 'Guadalajara', 'México', TRUE),
    ('La Casa Suspendida Teatro', 'Guadalajara', 'México', TRUE),
    ('El Venero', 'Guadalajara', 'México', TRUE),
    ('Teatro de la Ciudad de Monterrey', 'Monterrey', 'México', FALSE),
    ('Teatro del Centro de las Artes', 'Monterrey', 'México', FALSE),
    ('Teatro Versalles', 'Monterrey', 'México', FALSE),
    ('Teatro Nena Delgado', 'Monterrey', 'México', FALSE),
    ('Teatro Sara García', 'Guadalupe', 'México', FALSE),
    ('Teatro Universitario UANL', 'Monterrey', 'México', FALSE),
    ('Teatro Convex', 'Monterrey', 'México', FALSE),
    ('Dramático MX Foro', 'Monterrey', 'México', TRUE),
    ('Teatro del CECUT (Centro Cultural Tijuana)', 'Tijuana', 'México', FALSE),
    ('Teatro Zaragoza', 'Tijuana', 'México', FALSE),
    ('Teatro Rubén Vizcaíno Valencia', 'Tijuana', 'México', FALSE),
    ('Teatro del Estado', 'Mexicali', 'México', FALSE),
    ('Teatro Universitario y de los Periodistas Benito Juárez', 'Ensenada', 'México', FALSE),
    ('Foro Experimental del CECUT', 'Tijuana', 'México', TRUE),
    ('El Lugar del Nopal', 'Tijuana', 'México', TRUE),
    ('Camafeo Foro', 'Tijuana', 'México', TRUE),
    ('Teatro Juárez', 'Guanajuato', 'México', FALSE),
    ('Teatro Principal de Guanajuato', 'Guanajuato', 'México', FALSE),
    ('Teatro Cervantes', 'Guanajuato', 'México', FALSE),
    ('Teatro del Bicentenario Roberto Plasencia Saldaña', 'León', 'México', FALSE),
    ('Teatro Manuel Doblado', 'León', 'México', FALSE),
    ('Teatro Ángela Peralta', 'San Miguel de Allende', 'México', FALSE),
    ('Foro del Teatro Santa Ana', 'San Miguel de Allende', 'México', TRUE),
    ('Teatro José Peón Contreras', 'Mérida', 'México', FALSE),
    ('Teatro Armando Manzanero', 'Mérida', 'México', FALSE),
    ('Teatro Daniel Ayala Pérez', 'Mérida', 'México', FALSE),
    ('Teatro Fantasio', 'Mérida', 'México', FALSE),
    ('Foro Alternativo Rubén Chacón', 'Mérida', 'México', TRUE),
    ('Teatro Principal de Puebla', 'Puebla', 'México', FALSE),
    ('Teatro del Complejo Cultural Universitario BUAP', 'Puebla', 'México', FALSE),
    ('Teatro de la Ciudad de Puebla', 'Puebla', 'México', FALSE),
    ('Teatro Gabriel Pastor', 'Puebla', 'México', FALSE),
    ('Foro Karuzo', 'Puebla', 'México', TRUE),
    ('Teatro Macedonio Alcalá', 'Oaxaca de Juárez', 'México', FALSE),
    ('Teatro Juárez de Oaxaca', 'Oaxaca de Juárez', 'México', FALSE),
    ('Teatro Álvaro Carrillo', 'Oaxaca de Juárez', 'México', FALSE),
    ('Foro La Locomotora', 'Oaxaca de Juárez', 'México', TRUE),
    ('Teatro de la República', 'Santiago de Querétaro', 'México', FALSE),
    ('Teatro Metropolitano', 'Santiago de Querétaro', 'México', FALSE),
    ('Teatro de la Ciudad de Querétaro', 'Santiago de Querétaro', 'México', FALSE),
    ('Corral de Comedias de Querétaro', 'Santiago de Querétaro', 'México', FALSE),
    ('Teatro Sol y Luna', 'Santiago de Querétaro', 'México', TRUE),
    ('Teatro del Estado General Ignacio de la Llave', 'Xalapa', 'México', FALSE),
    ('Teatro Francisco Javier Clavijero', 'Veracruz', 'México', FALSE),
    ('Teatro de la Reforma', 'Veracruz', 'México', FALSE),
    ('Teatro J.J. Herrera', 'Xalapa', 'México', TRUE),
    ('Foro Área 51', 'Xalapa', 'México', TRUE),
    ('Teatro Ocampo', 'Morelia', 'México', FALSE),
    ('Teatro José Rubén Romero', 'Morelia', 'México', FALSE),
    ('Teatro Morelos', 'Morelia', 'México', FALSE),
    ('Foro La Bodega', 'Morelia', 'México', TRUE),
    ('Teatro de la Paz', 'San Luis Potosí', 'México', FALSE),
    ('Teatro Polivalente', 'San Luis Potosí', 'México', FALSE),
    ('Teatro Alarcón', 'San Luis Potosí', 'México', FALSE),
    ('Teatro Aguascalientes', 'Aguascalientes', 'México', FALSE),
    ('Teatro Morelos', 'Aguascalientes', 'México', FALSE),
    ('Teatro Leal y Romero', 'Aguascalientes', 'México', FALSE),
    ('Teatro Isauro Martínez', 'Torreón', 'México', FALSE),
    ('Teatro Fernando Soler', 'Saltillo', 'México', FALSE),
    ('Teatro Calderón', 'Zacatecas', 'México', FALSE),
    ('Teatro Fernando Calderón', 'Zacatecas', 'México', FALSE),
    ('Teatro Emilio Rabasa', 'Tuxtla Gutiérrez', 'México', FALSE),
    ('Teatro de la Ciudad Hermanos Domínguez', 'San Cristóbal de las Casas', 'México', FALSE),
    ('Teatro Victoria', 'Durango', 'México', FALSE),
    ('Teatro Ricardo Castro', 'Durango', 'México', FALSE),
    ('Teatro Pablo de Villavicencio', 'Culiacán', 'México', FALSE),
    ('Teatro Ángela Peralta', 'Mazatlán', 'México', FALSE),
    ('Teatro Emiliana de Zubeldía', 'Hermosillo', 'México', FALSE),
    ('Teatro de la Ciudad de La Paz', 'La Paz', 'México', FALSE),
    ('Teatro de Cancún', 'Cancún', 'México', FALSE),
    ('Teatro Ocampo', 'Cuernavaca', 'México', FALSE),
    ('Teatro Morelos', 'Toluca', 'México', FALSE),
    ('Teatro Hidalgo', 'Colima', 'México', FALSE),
    ('Teatro Esperanza Iris', 'Villahermosa', 'México', FALSE),
    ('Teatro Francisco de Paula Toro', 'Campeche', 'México', FALSE),
    ('Teatro de los Héroes', 'Chihuahua', 'México', FALSE),
    ('Teatro de la Ciudad de Chihuahua', 'Chihuahua', 'México', FALSE),
    ('Teatro Gota de Plata', 'Pachuca', 'México', FALSE),
    ('Teatro Xicohténcatl', 'Tlaxcala', 'México', FALSE),
    ('Teatro del Pueblo', 'Tepic', 'México', FALSE),
    ('Teatro Amalia G. de Castillo Ledón', 'Ciudad Victoria', 'México', FALSE),
    ('Teatro Juárez', 'Acapulco', 'México', FALSE)
) AS v(name, city, country, is_alternative_venue)
WHERE NOT EXISTS (
    SELECT 1 FROM "theaters" t
    WHERE t."name" = v.name AND t."city" = v.city
);

-- --- seed_companies_usa_mexico ---
-- Seed de compañías / productoras de EE. UU. y México
-- Columnas: name, country, focus (enfoque), base_city (ciudad base). verified = FALSE.
-- Idempotente: omite filas cuyo (name, country) ya exista en "companies".
INSERT INTO "companies" ("name", "country", "verified", "focus", "base_city")
SELECT v.name, v.country, FALSE, v.focus, v.base_city
FROM (VALUES
    -- Estados Unidos
    ('The Shubert Organization', 'USA', 'Commercial / Broadway', 'New York, NY'),
    ('The Nederlander Organization', 'USA', 'Commercial / Broadway', 'New York, NY'),
    ('Jujamcyn Theaters (ATG Entertainment)', 'USA', 'Commercial / Broadway', 'New York, NY'),
    ('Disney Theatrical Group', 'USA', 'Commercial / Family & Musicals', 'New York, NY'),
    ('Ambassador Theatre Group (ATG) US', 'USA', 'Commercial / Broadway & Touring', 'New York, NY'),
    ('Lincoln Center Theater', 'USA', 'Non-profit / Repertory & Broadway', 'New York, NY'),
    ('Roundabout Theatre Company', 'USA', 'Non-profit / Revivals & New Works', 'New York, NY'),
    ('Manhattan Theatre Club', 'USA', 'Non-profit / Contemporary & Broadway', 'New York, NY'),
    ('Second Stage Theater', 'USA', 'Non-profit / Contemporary American', 'New York, NY'),
    ('The Public Theater', 'USA', 'Non-profit / Contemporary & Shakespeare', 'New York, NY'),
    ('Playwrights Horizons', 'USA', 'Non-profit / New Works', 'New York, NY'),
    ('New York Theatre Workshop', 'USA', 'Non-profit / Contemporary & Experimental', 'New York, NY'),
    ('Signature Theatre', 'USA', 'Non-profit / Playwright-focused', 'New York, NY'),
    ('Atlantic Theater Company', 'USA', 'Non-profit / Contemporary & Ensemble', 'New York, NY'),
    ('MCC Theater', 'USA', 'Non-profit / Contemporary & New Works', 'New York, NY'),
    ('Vineyard Theatre', 'USA', 'Non-profit / New Works & Musicals', 'New York, NY'),
    ('Ars Nova', 'USA', 'Non-profit / Emerging Artists & Experimental', 'New York, NY'),
    ('Soho Rep', 'USA', 'Non-profit / Experimental & Contemporary', 'New York, NY'),
    ('St. Ann''s Warehouse', 'USA', 'Non-profit / Avant-Garde & International', 'Brooklyn, NY'),
    ('Theatre for a New Audience', 'USA', 'Non-profit / Classical & Shakespeare', 'Brooklyn, NY'),
    ('Classic Stage Company', 'USA', 'Non-profit / Classical & Revivals', 'New York, NY'),
    ('Irish Repertory Theatre', 'USA', 'Non-profit / Irish & Irish-American', 'New York, NY'),
    ('Primary Stages', 'USA', 'Non-profit / New American Plays', 'New York, NY'),
    ('Rattlestick Theater', 'USA', 'Non-profit / Contemporary & Social', 'New York, NY'),
    ('The Wooster Group', 'USA', 'Experimental / Avant-Garde', 'New York, NY'),
    ('La MaMa Experimental Theatre Club', 'USA', 'Experimental / Avant-Garde', 'New York, NY'),
    ('Clubbed Thumb', 'USA', 'Experimental / New Works', 'New York, NY'),
    ('The Civilians', 'USA', 'Investigative / Documentary Theater', 'Brooklyn, NY'),
    ('The Flea Theater', 'USA', 'Non-profit / Emerging Artists', 'New York, NY'),
    ('WP Theater', 'USA', 'Non-profit / Women+ Artists', 'New York, NY'),
    ('Ensemble Studio Theatre', 'USA', 'Non-profit / New Works', 'New York, NY'),
    ('Ma-Yi Theater Company', 'USA', 'Non-profit / Asian American', 'New York, NY'),
    ('Repertorio Español', 'USA', 'Non-profit / Spanish-Language & Latinx', 'New York, NY'),
    ('Pregones/PRTT', 'USA', 'Non-profit / Latinx & Bilingual', 'Bronx, NY'),
    ('National Black Theatre', 'USA', 'Non-profit / Black Theater', 'New York, NY'),
    ('Classical Theatre of Harlem', 'USA', 'Non-profit / Classical & Community', 'New York, NY'),
    ('New York City Center (Encores!)', 'USA', 'Non-profit / Musicals & Revivals', 'New York, NY'),
    ('BAM (Brooklyn Academy of Music)', 'USA', 'Non-profit / International & Contemporary', 'Brooklyn, NY'),
    ('The Shed', 'USA', 'Non-profit / Interdisciplinary', 'New York, NY'),
    ('Steppenwolf Theatre Company', 'USA', 'Ensemble / Contemporary', 'Chicago, IL'),
    ('Goodman Theatre', 'USA', 'Non-profit / Repertory & New Works', 'Chicago, IL'),
    ('Chicago Shakespeare Theater', 'USA', 'Non-profit / Classical & Musicals', 'Chicago, IL'),
    ('Lookingglass Theatre Company', 'USA', 'Ensemble / Physical & Visual', 'Chicago, IL'),
    ('Court Theatre', 'USA', 'Non-profit / Classical', 'Chicago, IL'),
    ('TimeLine Theatre Company', 'USA', 'Non-profit / History-inspired', 'Chicago, IL'),
    ('A Red Orchid Theatre', 'USA', 'Ensemble / Intimate & Contemporary', 'Chicago, IL'),
    ('The Neo-Futurists', 'USA', 'Experimental / Interactive', 'Chicago, IL'),
    ('Steep Theatre Company', 'USA', 'Ensemble / Contemporary', 'Chicago, IL'),
    ('Trap Door Theatre', 'USA', 'Experimental / Avant-Garde', 'Chicago, IL'),
    ('Writers Theatre', 'USA', 'Non-profit / Text-focused', 'Glencoe, IL'),
    ('Broadway In Chicago', 'USA', 'Commercial / Touring & Broadway', 'Chicago, IL'),
    ('Center Theatre Group', 'USA', 'Non-profit / Commercial & Contemporary', 'Los Angeles, CA'),
    ('Geffen Playhouse', 'USA', 'Non-profit / Contemporary & New Works', 'Los Angeles, CA'),
    ('Pasadena Playhouse', 'USA', 'Non-profit / Repertory & Musicals', 'Pasadena, CA'),
    ('The Actors'' Gang', 'USA', 'Ensemble / Experimental & Political', 'Culver City, CA'),
    ('Deaf West Theatre', 'USA', 'Inclusive / ASL & Musicals', 'Los Angeles, CA'),
    ('East West Players', 'USA', 'Non-profit / Asian American', 'Los Angeles, CA'),
    ('Latino Theater Company', 'USA', 'Non-profit / Latinx', 'Los Angeles, CA'),
    ('Fountain Theatre', 'USA', 'Non-profit / Intimate & Social', 'Los Angeles, CA'),
    ('Rogue Machine Theatre', 'USA', 'Ensemble / Contemporary', 'Los Angeles, CA'),
    ('The Echo Theater Company', 'USA', 'Ensemble / New Works', 'Los Angeles, CA'),
    ('24th Street Theatre', 'USA', 'Non-profit / Youth & Contemporary', 'Los Angeles, CA'),
    ('The Old Globe', 'USA', 'Non-profit / Classical & Musicals', 'San Diego, CA'),
    ('La Jolla Playhouse', 'USA', 'Non-profit / New Works & Musicals', 'La Jolla, CA'),
    ('South Coast Repertory', 'USA', 'Non-profit / New Works & Repertory', 'Costa Mesa, CA'),
    ('American Conservatory Theater (A.C.T.)', 'USA', 'Non-profit / Repertory & Training', 'San Francisco, CA'),
    ('Berkeley Repertory Theatre', 'USA', 'Non-profit / Contemporary & New Works', 'Berkeley, CA'),
    ('San Francisco Playhouse', 'USA', 'Non-profit / Contemporary', 'San Francisco, CA'),
    ('Magic Theatre', 'USA', 'Non-profit / New Works', 'San Francisco, CA'),
    ('Oregon Shakespeare Festival', 'USA', 'Non-profit / Classical & Repertory', 'Ashland, OR'),
    ('Seattle Rep', 'USA', 'Non-profit / Repertory & Contemporary', 'Seattle, WA'),
    ('5th Avenue Theatre', 'USA', 'Non-profit / Musicals', 'Seattle, WA'),
    ('American Repertory Theater (A.R.T.)', 'USA', 'Non-profit / Experimental & Musicals', 'Cambridge, MA'),
    ('Huntington Theatre Company', 'USA', 'Non-profit / Repertory & New Works', 'Boston, MA'),
    ('Speakeasy Stage Company', 'USA', 'Non-profit / Contemporary', 'Boston, MA'),
    ('Arena Stage', 'USA', 'Non-profit / American Theater', 'Washington, D.C.'),
    ('Shakespeare Theatre Company', 'USA', 'Non-profit / Classical', 'Washington, D.C.'),
    ('Woolly Mammoth Theatre Company', 'USA', 'Non-profit / Experimental & Provocative', 'Washington, D.C.'),
    ('Signature Theatre (VA)', 'USA', 'Non-profit / Musicals & Contemporary', 'Arlington, VA'),
    ('Studio Theatre', 'USA', 'Non-profit / Contemporary', 'Washington, D.C.'),
    ('Guthrie Theater', 'USA', 'Non-profit / Classical & Repertory', 'Minneapolis, MN'),
    ('Children''s Theatre Company', 'USA', 'Non-profit / Youth & Family', 'Minneapolis, MN'),
    ('Alley Theatre', 'USA', 'Non-profit / Repertory & Classical', 'Houston, TX'),
    ('Dallas Theater Center', 'USA', 'Non-profit / Contemporary & Classical', 'Dallas, TX'),
    ('Alliance Theatre', 'USA', 'Non-profit / New Works & Musicals', 'Atlanta, GA'),
    ('Actors Theatre of Louisville', 'USA', 'Non-profit / New Works', 'Louisville, KY'),
    ('Denver Center Theatre Company', 'USA', 'Non-profit / Repertory & Touring', 'Denver, CO'),
    ('Cleveland Play House', 'USA', 'Non-profit / Repertory', 'Cleveland, OH'),
    ('Cincinnati Playhouse in the Park', 'USA', 'Non-profit / Repertory', 'Cincinnati, OH'),
    ('Milwaukee Repertory Theater', 'USA', 'Non-profit / Repertory', 'Milwaukee, WI'),
    ('Arden Theatre Company', 'USA', 'Non-profit / Contemporary & Family', 'Philadelphia, PA'),
    ('Walnut Street Theatre', 'USA', 'Non-profit / Traditional & Musicals', 'Philadelphia, PA'),
    ('The Wilma Theater', 'USA', 'Non-profit / Experimental & International', 'Philadelphia, PA'),
    ('Yale Repertory Theatre', 'USA', 'University / New Works & Classical', 'New Haven, CT'),
    ('Long Wharf Theatre', 'USA', 'Non-profit / Contemporary', 'New Haven, CT'),
    ('Goodspeed Musicals', 'USA', 'Non-profit / Musicals', 'East Haddam, CT'),
    ('McCarter Theatre Center', 'USA', 'Non-profit / Repertory & New Works', 'Princeton, NJ'),
    ('Paper Mill Playhouse', 'USA', 'Non-profit / Musicals', 'Millburn, NJ'),
    ('Williamstown Theatre Festival', 'USA', 'Summer Festival / New Works & Revivals', 'Williamstown, MA'),
    ('Ambassador / Broadway Across America', 'USA', 'Commercial / National Touring', 'New York, NY'),
    -- México
    ('OCESA Teatro', 'México', 'Comercial / Musicales', 'Ciudad de México'),
    ('MejorTeatro (Morris Gilbert)', 'México', 'Comercial / Musicales', 'Ciudad de México'),
    ('Gou Producciones (Alejandro Gou)', 'México', 'Comercial / Musicales', 'Ciudad de México'),
    ('Teatro en Breve', 'México', 'Microteatro / Independiente', 'Ciudad de México'),
    ('Por Piedad Teatro', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('La Teatrería', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('Once Once Producciones', 'México', 'Comercial / Contemporáneo', 'Ciudad de México'),
    ('Teatro de Ciertos Habitantes', 'México', 'Contemporáneo / Experimental', 'Ciudad de México'),
    ('Lagartijas Tiradas al Sol', 'México', 'Teatro documental / Experimental', 'Ciudad de México'),
    ('Teatro Línea de Sombra', 'México', 'Contemporáneo / Investigación', 'Ciudad de México'),
    ('Vaca 35 Teatro en Grupo', 'México', 'Experimental / Independiente', 'Ciudad de México'),
    ('Los Colochos Teatro', 'México', 'Contemporáneo / Clásicos adaptados', 'Ciudad de México'),
    ('La Máquina de Teatro', 'México', 'Experimental / Contemporáneo', 'Ciudad de México'),
    ('Teatro Ojo', 'México', 'Experimental / Interdisciplinario', 'Ciudad de México'),
    ('Seña y Verbo: Teatro de Sordos', 'México', 'Inclusivo / Contemporáneo', 'Ciudad de México'),
    ('Las Reinas Chulas', 'México', 'Cabaret / Sátira política', 'Ciudad de México'),
    ('Teatro de la Rendija', 'México', 'Contemporáneo / Investigación', 'Mérida, Yucatán'),
    ('La Trouppe', 'México', 'Teatro familiar / Títeres', 'Ciudad de México'),
    ('Marionetas de la Esquina', 'México', 'Teatro infantil / Títeres', 'Ciudad de México'),
    ('Bálsamo Teatro', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('Banda de Teatro', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('Teatro Bárbaro', 'México', 'Contemporáneo / Independiente', 'Chihuahua, Chihuahua'),
    ('A la Deriva Teatro', 'México', 'Teatro para jóvenes audiencias', 'Guadalajara, Jalisco'),
    ('Líneas de Fuga', 'México', 'Contemporáneo / Independiente', 'Guadalajara, Jalisco'),
    ('Luna Morena Taller Experimental de Títeres', 'México', 'Títeres / Teatro visual', 'Guadalajara, Jalisco'),
    ('Teatralia', 'México', 'Infantil / Familiar', 'Guadalajara, Jalisco'),
    ('Colectivo Transeúnte', 'México', 'Contemporáneo / Independiente', 'Guadalajara, Jalisco'),
    ('Teatro de Babel', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('Conejo con Prisa', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('Playhouse Entertainment', 'México', 'Comercial / Musicales', 'Ciudad de México'),
    ('Ícaro Teatro', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('Teatro UNAM', 'México', 'Institucional / Universitario', 'Ciudad de México'),
    ('Compañía Nacional de Teatro (CNT)', 'México', 'Institucional / Repertorio', 'Ciudad de México'),
    ('Teatro del Farfullero', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('La Sociedad de las Sombras', 'México', 'Experimental / Visual', 'Ciudad de México'),
    ('Producciones La Tira', 'México', 'Independiente / Comedia', 'Ciudad de México'),
    ('Tercera Llamada Producciones', 'México', 'Comercial / Contemporáneo', 'Ciudad de México'),
    ('3er Acto Producciones', 'México', 'Comercial / Musicales', 'Ciudad de México'),
    ('Teatro en Casa', 'México', 'Independiente / Alternativo', 'Ciudad de México'),
    ('Siete Veces Adiós Producciones (Ola Ke Ase)', 'México', 'Comercial / Musicales', 'Ciudad de México'),
    ('Teatro sin Paredes', 'México', 'Contemporáneo / Comunitario', 'Ciudad de México'),
    ('Carretera 45 Teatro', 'México', 'Contemporáneo / Social', 'Ciudad de México'),
    ('Compañía Titular de Teatro de la Universidad Veracruzana (ORTEUV)', 'México', 'Institucional / Repertorio', 'Xalapa, Veracruz'),
    ('Área 51 Foro Teatral (Colectivo)', 'México', 'Independiente / Contemporáneo', 'Xalapa, Veracruz'),
    ('La Caja Negra Producciones', 'México', 'Independiente / Contemporáneo', 'Xalapa, Veracruz'),
    ('Tijuana Hace Teatro', 'México', 'Contemporáneo / Comunitario', 'Tijuana, Baja California'),
    ('Teatro en el Incendio', 'México', 'Contemporáneo / Experimental', 'Tijuana, Baja California'),
    ('Colectivo de Teatro en Espiral', 'México', 'Contemporáneo / Experimental', 'Tijuana, Baja California'),
    ('Inmigrantes Teatro', 'México', 'Contemporáneo / Fronterizo', 'Tijuana, Baja California'),
    ('Teatro del Norte', 'México', 'Contemporáneo / Independiente', 'Monterrey, Nuevo León'),
    ('Dramático MX', 'México', 'Independiente / Contemporáneo', 'Monterrey, Nuevo León'),
    ('Gorguz Teatro', 'México', 'Contemporáneo / Independiente', 'Monterrey, Nuevo León'),
    ('Foco Teatro', 'México', 'Independiente / Contemporáneo', 'Monterrey, Nuevo León'),
    ('La Casa de la Teatro', 'México', 'Independiente / Alternativo', 'Monterrey, Nuevo León'),
    ('Teatro Nena Delgado Producciones', 'México', 'Comercial / Comedia', 'Monterrey, Nuevo León'),
    ('Rubén Ortiz Producciones', 'México', 'Comercial / Comedia', 'Ciudad de México'),
    ('Daniel Gómez Casanova Producciones', 'México', 'Comercial / Drama', 'Ciudad de México'),
    ('Sergio Gabriel Producciones', 'México', 'Comercial / Comedia y Drama', 'Ciudad de México'),
    ('Gerardo Quiroz Producciones', 'México', 'Comercial / Musicales', 'Ciudad de México'),
    ('Tina Galindo / Claudio Carrera Producciones', 'México', 'Comercial / Drama y Musicales', 'Ciudad de México'),
    ('Bobo Producciones (Teatro)', 'México', 'Comercial / Musicales', 'Ciudad de México'),
    ('Teatro Milán / Foro Lucerna Producciones', 'México', 'Comercial / Contemporáneo', 'Ciudad de México'),
    ('La Capilla Producciones', 'México', 'Independiente / Contemporáneo', 'Ciudad de México'),
    ('El Milagro (Producciones)', 'México', 'Contemporáneo / Repertorio', 'Ciudad de México'),
    ('Contigo América (Institución Teatral Independiente)', 'México', 'Independiente / Contemporáneo', 'Ciudad de México'),
    ('Teatro El Galpón', 'México', 'Independiente / Familiar', 'Ciudad de México'),
    ('La Quinta Teatro', 'México', 'Teatro callejero / Familiar', 'Ciudad de México'),
    ('Triciclo Rojo', 'México', 'Clown / Danza-teatro infantil', 'Ciudad de México'),
    ('Sensacional de Maricones', 'México', 'Cabaret / Disidencia', 'Ciudad de México'),
    ('Teatro de la Gruta Producciones', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('Fénix Novohispano', 'México', 'Clásico / Teatro del Siglo de Oro', 'Ciudad de México'),
    ('Carro de Comedias UNAM', 'México', 'Teatro itinerante / Clásico', 'Ciudad de México'),
    ('Corral de Comedias de Querétaro', 'México', 'Tradicional / Comedia', 'Santiago de Querétaro, Querétaro'),
    ('Teatro Sol y Luna', 'México', 'Comedia / Familiar', 'Santiago de Querétaro, Querétaro'),
    ('La Gaviota Teatro', 'México', 'Infantil / Familiar', 'Santiago de Querétaro, Querétaro'),
    ('Sótano Teatro', 'México', 'Independiente / Contemporáneo', 'Santiago de Querétaro, Querétaro'),
    ('La Locomotora Foro Escénico', 'México', 'Independiente / Contemporáneo', 'Oaxaca de Juárez, Oaxaca'),
    ('Teatro Juárez Producciones', 'México', 'Contemporáneo / Regional', 'Oaxaca de Juárez, Oaxaca'),
    ('La Puerta Abierta Teatro', 'México', 'Infantil / Títeres', 'Puebla, Puebla'),
    ('Teatro Principal Producciones Puebla', 'México', 'Comercial / Tradicional', 'Puebla, Puebla'),
    ('Foro Karuzo Producciones', 'México', 'Independiente / Contemporáneo', 'Puebla, Puebla'),
    ('Colectivo Escénico El Arce', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('Aksenti Danza Teatro', 'México', 'Danza-teatro / Contemporáneo', 'Ciudad de México'),
    ('Teatro de los Sótanos', 'México', 'Contemporáneo / Independiente', 'Ciudad de México'),
    ('La Liga Teatro Elástico', 'México', 'Teatro de calle / Títeres gigantes', 'Ciudad de México'),
    ('Berrinche Teatro', 'México', 'Infantil / Contemporáneo', 'Ciudad de México'),
    ('Idioteatro', 'México', 'Improvisación / Comedia', 'Ciudad de México'),
    ('Complot Escena', 'México', 'Improvisación / Comedia', 'Ciudad de México'),
    ('ImproTOP', 'México', 'Improvisación / Comercial', 'Ciudad de México'),
    ('La Gran Pompa', 'México', 'Clown / Cabaret', 'Ciudad de México'),
    ('Cía. Los Estrouberry Clowns', 'México', 'Clown / Familiar', 'Ciudad de México'),
    ('Teatro Entre 2', 'México', 'Independiente / Contemporáneo', 'Ciudad de México'),
    ('La Furia Producciones', 'México', 'Independiente / Contemporáneo', 'Ciudad de México'),
    ('Ígneo Teatro', 'México', 'Independiente / Experimental', 'Ciudad de México'),
    ('Tía Maruca Producciones', 'México', 'Independiente / Comedia', 'Mérida, Yucatán'),
    ('Borba Teatro', 'México', 'Contemporáneo / Regional', 'Mérida, Yucatán'),
    ('Colectivo Teatro Sinergia', 'México', 'Independiente / Contemporáneo', 'Culiacán, Sinaloa'),
    ('Sabaiba Teatro', 'México', 'Infantil / Regional', 'Culiacán, Sinaloa'),
    ('L''Ormiga Títeres', 'México', 'Títeres / Infantil', 'Hermosillo, Sonora'),
    ('Compañía Teatral del Norte (CTN)', 'México', 'Contemporáneo / Repertorio', 'Hermosillo, Sonora')
) AS v(name, country, focus, base_city)
WHERE NOT EXISTS (
    SELECT 1 FROM "companies" c
    WHERE c."name" = v.name AND c."country" = v.country
);

-- --- seed_theaters_usa_london ---
-- Seed de teatros en EE. UU. y Londres
-- is_alternative_venue = TRUE para espacios alternativos / de pequeño formato.
-- Idempotente: omite filas cuyo (name, city) ya exista en "theaters".
INSERT INTO "theaters" ("name", "city", "country", "is_alternative_venue")
SELECT v.name, v.city, v.country, v.is_alternative_venue
FROM (VALUES
    -- USA
    ('Gershwin Theatre', 'New York', 'USA', FALSE),
    ('Minskoff Theatre', 'New York', 'USA', FALSE),
    ('Richard Rodgers Theatre', 'New York', 'USA', FALSE),
    ('Imperial Theatre', 'New York', 'USA', FALSE),
    ('St. James Theatre', 'New York', 'USA', FALSE),
    ('Majestic Theatre', 'New York', 'USA', FALSE),
    ('Shubert Theatre', 'New York', 'USA', FALSE),
    ('Winter Garden Theatre', 'New York', 'USA', FALSE),
    ('Broadway Theatre', 'New York', 'USA', FALSE),
    ('Neil Simon Theatre', 'New York', 'USA', FALSE),
    ('Al Hirschfeld Theatre', 'New York', 'USA', FALSE),
    ('Lunt-Fontanne Theatre', 'New York', 'USA', FALSE),
    ('New Amsterdam Theatre', 'New York', 'USA', FALSE),
    ('Lyric Theatre', 'New York', 'USA', FALSE),
    ('Eugene O''Neill Theatre', 'New York', 'USA', FALSE),
    ('August Wilson Theatre', 'New York', 'USA', FALSE),
    ('Walter Kerr Theatre', 'New York', 'USA', FALSE),
    ('Palace Theatre', 'New York', 'USA', FALSE),
    ('Marquis Theatre', 'New York', 'USA', FALSE),
    ('Lyceum Theatre', 'New York', 'USA', FALSE),
    ('Belasco Theatre', 'New York', 'USA', FALSE),
    ('Ethel Barrymore Theatre', 'New York', 'USA', FALSE),
    ('Booth Theatre', 'New York', 'USA', FALSE),
    ('Music Box Theatre', 'New York', 'USA', FALSE),
    ('Golden Theatre', 'New York', 'USA', FALSE),
    ('Bernard B. Jacobs Theatre', 'New York', 'USA', FALSE),
    ('Gerald Schoenfeld Theatre', 'New York', 'USA', FALSE),
    ('Longacre Theatre', 'New York', 'USA', FALSE),
    ('Ambassador Theatre', 'New York', 'USA', FALSE),
    ('Brooks Atkinson Theatre (Lena Horne)', 'New York', 'USA', FALSE),
    ('Hudson Theatre', 'New York', 'USA', FALSE),
    ('Vivian Beaumont Theater', 'New York', 'USA', FALSE),
    ('American Airlines Theatre (Todd Haimes)', 'New York', 'USA', FALSE),
    ('Samuel J. Friedman Theatre', 'New York', 'USA', FALSE),
    ('Stephen Sondheim Theatre', 'New York', 'USA', FALSE),
    ('Studio 54', 'New York', 'USA', FALSE),
    ('Circle in the Square Theatre', 'New York', 'USA', FALSE),
    ('Hayes Theater', 'New York', 'USA', FALSE),
    ('Nederlander Theatre', 'New York', 'USA', FALSE),
    ('James Earl Jones Theatre', 'New York', 'USA', FALSE),
    ('The Public Theater (Newman Theater)', 'New York', 'USA', FALSE),
    ('New York Theatre Workshop', 'New York', 'USA', FALSE),
    ('BAM Howard Gilman Opera House', 'Brooklyn', 'USA', FALSE),
    ('St. Ann''s Warehouse', 'Brooklyn', 'USA', FALSE),
    ('Chicago Theatre', 'Chicago', 'USA', FALSE),
    ('Steppenwolf Theatre', 'Chicago', 'USA', FALSE),
    ('Goodman Theatre', 'Chicago', 'USA', FALSE),
    ('Chicago Shakespeare Theater', 'Chicago', 'USA', FALSE),
    ('CIBC Theatre', 'Chicago', 'USA', FALSE),
    ('Cadillac Palace Theatre', 'Chicago', 'USA', FALSE),
    ('James M. Nederlander Theatre', 'Chicago', 'USA', FALSE),
    ('Lookingglass Theatre', 'Chicago', 'USA', FALSE),
    ('Victory Gardens Theater', 'Chicago', 'USA', FALSE),
    ('Court Theatre', 'Chicago', 'USA', FALSE),
    ('Pantages Theatre', 'Los Angeles', 'USA', FALSE),
    ('Ahmanson Theatre', 'Los Angeles', 'USA', FALSE),
    ('Mark Taper Forum', 'Los Angeles', 'USA', FALSE),
    ('Kirk Douglas Theatre', 'Culver City', 'USA', FALSE),
    ('Geffen Playhouse', 'Los Angeles', 'USA', FALSE),
    ('Dolby Theatre', 'Los Angeles', 'USA', FALSE),
    ('Pasadena Playhouse', 'Pasadena', 'USA', FALSE),
    ('Old Globe Theatre', 'San Diego', 'USA', FALSE),
    ('La Jolla Playhouse', 'La Jolla', 'USA', FALSE),
    ('South Coast Repertory', 'Costa Mesa', 'USA', FALSE),
    ('American Repertory Theater (Loeb)', 'Cambridge', 'USA', FALSE),
    ('Huntington Theatre', 'Boston', 'USA', FALSE),
    ('Emerson Colonial Theatre', 'Boston', 'USA', FALSE),
    ('Arena Stage', 'Washington D.C.', 'USA', FALSE),
    ('Shakespeare Theatre Company (Sidney Harman Hall)', 'Washington D.C.', 'USA', FALSE),
    ('Kennedy Center Eisenhower Theater', 'Washington D.C.', 'USA', FALSE),
    ('Woolly Mammoth Theatre', 'Washington D.C.', 'USA', FALSE),
    ('Ford''s Theatre', 'Washington D.C.', 'USA', FALSE),
    ('Guthrie Theater', 'Minneapolis', 'USA', FALSE),
    ('Seattle Rep', 'Seattle', 'USA', FALSE),
    ('5th Avenue Theatre', 'Seattle', 'USA', FALSE),
    ('Paramount Theatre', 'Seattle', 'USA', FALSE),
    ('Berkeley Repertory Theatre', 'Berkeley', 'USA', FALSE),
    ('American Conservatory Theater (Toni Rembe)', 'San Francisco', 'USA', FALSE),
    ('Orpheum Theatre', 'San Francisco', 'USA', FALSE),
    ('Curran Theatre', 'San Francisco', 'USA', FALSE),
    ('Alley Theatre', 'Houston', 'USA', FALSE),
    ('Dallas Theater Center (Wyly)', 'Dallas', 'USA', FALSE),
    ('Alliance Theatre', 'Atlanta', 'USA', FALSE),
    ('Fox Theatre', 'Atlanta', 'USA', FALSE),
    ('Oregon Shakespeare Festival (Bowmer)', 'Ashland', 'USA', FALSE),
    ('Denver Center (Buell Theatre)', 'Denver', 'USA', FALSE),
    ('Cleveland Play House (Allen Theatre)', 'Cleveland', 'USA', FALSE),
    ('Goodspeed Opera House', 'East Haddam', 'USA', FALSE),
    ('Yale Repertory Theatre', 'New Haven', 'USA', FALSE),
    ('McCarter Theatre Center', 'Princeton', 'USA', FALSE),
    ('Paper Mill Playhouse', 'Millburn', 'USA', FALSE),
    ('Walnut Street Theatre', 'Philadelphia', 'USA', FALSE),
    ('Arden Theatre Company', 'Philadelphia', 'USA', FALSE),
    ('Actors Theatre of Louisville', 'Louisville', 'USA', FALSE),
    ('Milwaukee Repertory Theater', 'Milwaukee', 'USA', FALSE),
    ('The Brick Theater', 'Brooklyn', 'USA', TRUE),
    ('Dixon Place (Lounge)', 'New York', 'USA', TRUE),
    ('Clubbed Thumb (The Wild Project)', 'New York', 'USA', TRUE),
    ('Theatre for a New City (Cino Theater)', 'New York', 'USA', TRUE),
    ('Under St. Marks', 'New York', 'USA', TRUE),
    ('The Tank (98-seat Space)', 'New York', 'USA', TRUE),
    ('Soho Rep', 'New York', 'USA', TRUE),
    ('59E59 Theaters (Theater C)', 'New York', 'USA', TRUE),
    ('Ars Nova (Greenwich House Studio)', 'New York', 'USA', TRUE),
    ('Here Arts Center (Dorothy B. Williams)', 'New York', 'USA', TRUE),
    ('New Ohio Theatre (Archive)', 'New York', 'USA', TRUE),
    ('Kraine Theater', 'New York', 'USA', TRUE),
    ('Gene Frankel Theatre', 'New York', 'USA', TRUE),
    ('La MaMa (The Club)', 'New York', 'USA', TRUE),
    ('A Red Orchid Theatre', 'Chicago', 'USA', TRUE),
    ('The Neo-Futurist Theater', 'Chicago', 'USA', TRUE),
    ('Steep Theatre', 'Chicago', 'USA', TRUE),
    ('The Den Theatre (Upstairs Main)', 'Chicago', 'USA', TRUE),
    ('Trap Door Theatre', 'Chicago', 'USA', TRUE),
    ('24th Street Theatre', 'Los Angeles', 'USA', TRUE),
    ('The Echo Theater Company', 'Los Angeles', 'USA', TRUE),
    ('Sacred Fools Theater (Second Stage)', 'Los Angeles', 'USA', TRUE),
    ('Rogue Machine Theatre', 'Los Angeles', 'USA', TRUE),
    ('Fountain Theatre', 'Los Angeles', 'USA', TRUE),
    ('The Marsh (Studio)', 'San Francisco', 'USA', TRUE),
    -- Londres
    ('Adelphi Theatre', 'London', 'United Kingdom', FALSE),
    ('Aldwych Theatre', 'London', 'United Kingdom', FALSE),
    ('Ambassadors Theatre', 'London', 'United Kingdom', FALSE),
    ('Apollo Theatre', 'London', 'United Kingdom', FALSE),
    ('Apollo Victoria Theatre', 'London', 'United Kingdom', FALSE),
    ('Cambridge Theatre', 'London', 'United Kingdom', FALSE),
    ('Criterion Theatre', 'London', 'United Kingdom', FALSE),
    ('Dominion Theatre', 'London', 'United Kingdom', FALSE),
    ('Duchess Theatre', 'London', 'United Kingdom', FALSE),
    ('Duke of York''s Theatre', 'London', 'United Kingdom', FALSE),
    ('Fortune Theatre', 'London', 'United Kingdom', FALSE),
    ('Garrick Theatre', 'London', 'United Kingdom', FALSE),
    ('Gielgud Theatre', 'London', 'United Kingdom', FALSE),
    ('Gillian Lynne Theatre', 'London', 'United Kingdom', FALSE),
    ('Harold Pinter Theatre', 'London', 'United Kingdom', FALSE),
    ('His Majesty''s Theatre', 'London', 'United Kingdom', FALSE),
    ('London Palladium', 'London', 'United Kingdom', FALSE),
    ('Lyceum Theatre', 'London', 'United Kingdom', FALSE),
    ('Lyric Theatre', 'London', 'United Kingdom', FALSE),
    ('Noël Coward Theatre', 'London', 'United Kingdom', FALSE),
    ('Novello Theatre', 'London', 'United Kingdom', FALSE),
    ('Palace Theatre', 'London', 'United Kingdom', FALSE),
    ('Phoenix Theatre', 'London', 'United Kingdom', FALSE),
    ('Piccadilly Theatre', 'London', 'United Kingdom', FALSE),
    ('Playhouse Theatre (Kit Kat Club)', 'London', 'United Kingdom', FALSE),
    ('Prince Edward Theatre', 'London', 'United Kingdom', FALSE),
    ('Prince of Wales Theatre', 'London', 'United Kingdom', FALSE),
    ('Savoy Theatre', 'London', 'United Kingdom', FALSE),
    ('Shaftesbury Theatre', 'London', 'United Kingdom', FALSE),
    ('Sondheim Theatre', 'London', 'United Kingdom', FALSE),
    ('St Martin''s Theatre', 'London', 'United Kingdom', FALSE),
    ('Theatre Royal Drury Lane', 'London', 'United Kingdom', FALSE),
    ('Theatre Royal Haymarket', 'London', 'United Kingdom', FALSE),
    ('Trafalgar Theatre', 'London', 'United Kingdom', FALSE),
    ('Vaudeville Theatre', 'London', 'United Kingdom', FALSE),
    ('Victoria Palace Theatre', 'London', 'United Kingdom', FALSE),
    ('Wyndham''s Theatre', 'London', 'United Kingdom', FALSE),
    ('@sohoplace', 'London', 'United Kingdom', FALSE),
    ('National Theatre (Olivier)', 'London', 'United Kingdom', FALSE),
    ('National Theatre (Lyttelton)', 'London', 'United Kingdom', FALSE),
    ('National Theatre (Dorfman)', 'London', 'United Kingdom', FALSE),
    ('Shakespeare''s Globe', 'London', 'United Kingdom', FALSE),
    ('Sam Wanamaker Playhouse', 'London', 'United Kingdom', FALSE),
    ('The Old Vic', 'London', 'United Kingdom', FALSE),
    ('Young Vic', 'London', 'United Kingdom', FALSE),
    ('Barbican Theatre', 'London', 'United Kingdom', FALSE),
    ('Almeida Theatre', 'London', 'United Kingdom', FALSE),
    ('Donmar Warehouse', 'London', 'United Kingdom', FALSE),
    ('Royal Court Theatre (Jerwood Theatre Downstairs)', 'London', 'United Kingdom', FALSE),
    ('Bridge Theatre', 'London', 'United Kingdom', FALSE),
    ('Lyric Hammersmith', 'London', 'United Kingdom', FALSE),
    ('Sadler''s Wells Theatre', 'London', 'United Kingdom', FALSE),
    ('Regent''s Park Open Air Theatre', 'London', 'United Kingdom', FALSE),
    ('Kiln Theatre', 'London', 'United Kingdom', FALSE),
    ('Hampstead Theatre', 'London', 'United Kingdom', FALSE),
    ('Menier Chocolate Factory', 'London', 'United Kingdom', FALSE),
    ('Southwark Playhouse (Borough)', 'London', 'United Kingdom', FALSE),
    ('Southwark Playhouse (Elephant)', 'London', 'United Kingdom', FALSE),
    ('Park Theatre (Park200)', 'London', 'United Kingdom', FALSE),
    ('Arcola Theatre (Studio 1)', 'London', 'United Kingdom', FALSE),
    ('Battersea Arts Centre', 'London', 'United Kingdom', FALSE),
    ('Bush Theatre', 'London', 'United Kingdom', FALSE),
    ('Rose Theatre Kingston', 'London', 'United Kingdom', FALSE),
    ('Theatre Royal Stratford East', 'London', 'United Kingdom', FALSE),
    ('Wilton''s Music Hall', 'London', 'United Kingdom', FALSE),
    ('Greenwich Theatre', 'London', 'United Kingdom', FALSE),
    ('Orange Tree Theatre', 'London', 'United Kingdom', FALSE),
    ('Jermyn Street Theatre', 'London', 'United Kingdom', FALSE),
    ('Soho Theatre', 'London', 'United Kingdom', FALSE),
    ('Charing Cross Theatre', 'London', 'United Kingdom', FALSE),
    ('The Other Palace', 'London', 'United Kingdom', FALSE),
    ('Arts Theatre', 'London', 'United Kingdom', FALSE),
    ('Peacock Theatre', 'London', 'United Kingdom', FALSE),
    ('Royal Albert Hall', 'London', 'United Kingdom', FALSE),
    ('Richmond Theatre', 'London', 'United Kingdom', FALSE),
    ('Royal Court Theatre (Jerwood Theatre Upstairs)', 'London', 'United Kingdom', TRUE),
    ('Park Theatre (Park90)', 'London', 'United Kingdom', TRUE),
    ('Arcola Theatre (Studio 2)', 'London', 'United Kingdom', TRUE),
    ('Bush Theatre (Studio)', 'London', 'United Kingdom', TRUE),
    ('Hampstead Theatre (Downstairs)', 'London', 'United Kingdom', TRUE),
    ('Young Vic (Maria)', 'London', 'United Kingdom', TRUE),
    ('Young Vic (Clare)', 'London', 'United Kingdom', TRUE),
    ('Finborough Theatre', 'London', 'United Kingdom', TRUE),
    ('King''s Head Theatre', 'London', 'United Kingdom', TRUE),
    ('Theatre503', 'London', 'United Kingdom', TRUE),
    ('The Vaults (Studio)', 'London', 'United Kingdom', TRUE),
    ('New Diorama Theatre', 'London', 'United Kingdom', TRUE),
    ('Omnibus Theatre', 'London', 'United Kingdom', TRUE),
    ('The Gate Theatre', 'London', 'United Kingdom', TRUE),
    ('Old Red Lion Theatre', 'London', 'United Kingdom', TRUE),
    ('The Hope Theatre', 'London', 'United Kingdom', TRUE),
    ('Above The Stag Theatre', 'London', 'United Kingdom', TRUE),
    ('Camden People''s Theatre', 'London', 'United Kingdom', TRUE),
    ('White Bear Theatre', 'London', 'United Kingdom', TRUE),
    ('The Courtyard Theatre (Studio)', 'London', 'United Kingdom', TRUE),
    ('Barons Court Theatre', 'London', 'United Kingdom', TRUE),
    ('Drayton Arms Theatre', 'London', 'United Kingdom', TRUE),
    ('Bread & Roses Theatre', 'London', 'United Kingdom', TRUE),
    ('The Space (Isle of Dogs)', 'London', 'United Kingdom', TRUE),
    ('Jack Studio Theatre', 'London', 'United Kingdom', TRUE),
    ('Hen & Chickens Theatre', 'London', 'United Kingdom', TRUE),
    ('Etcetera Theatre', 'London', 'United Kingdom', TRUE),
    ('Blue Elephant Theatre', 'London', 'United Kingdom', TRUE),
    ('Tabard Theatre', 'London', 'United Kingdom', TRUE),
    ('Upstairs at the Gatehouse', 'London', 'United Kingdom', TRUE)
) AS v(name, city, country, is_alternative_venue)
WHERE NOT EXISTS (
    SELECT 1 FROM "theaters" t
    WHERE t."name" = v.name AND t."city" = v.city
);

-- --- seed_plays_mexico_2026 ---
-- Seed de obras (plays): producciones de teatro en México 2026
-- title_en se llena con el mismo título en español (columna NOT NULL); synopsis_en queda NULL.
-- Idempotente: omite filas cuyo (title_es) ya exista en "plays".
INSERT INTO "plays" ("title_es", "title_en", "synopsis_es", "genre", "origin_country", "premiere_year")
SELECT v.title_es, v.title_en, v.synopsis_es, v.genre, v.origin_country, v.premiere_year
FROM (VALUES
    ('Matilda, El Musical', 'Matilda, El Musical', 'Matilda es una niña brillante y lectora apasionada que usa su ingenio y poderes telequinéticos para enfrentar a sus padres egoístas y a la temible directora Tronchatoro.', 'Musical / Familiar', 'Reino Unido', 2010),
    ('El Rey León', 'El Rey León', 'Un joven príncipe león debe aceptar su destino y reclamar su lugar en el ciclo de la vida tras la traición de su tío Scar.', 'Musical / Familiar', 'Estados Unidos', 1997),
    ('El Fantasma de la Ópera', 'El Fantasma de la Ópera', 'Un misterioso genio musical que habita bajo la Ópera de París se obsesiona con Christine Daaé, una joven soprano a la que convierte en estrella.', 'Musical / Drama romántico', 'Reino Unido', 1986),
    ('Urinetown: El Musical', 'Urinetown: El Musical', 'Sátira distópica sobre una ciudad afectada por una grave sequía donde una corporación corrupta controla los baños públicos y el acceso al agua.', 'Musical / Sátira', 'Estados Unidos', 2001),
    ('Ride the Cyclone', 'Ride the Cyclone', 'Seis adolescentes de un coro escolar mueren en un accidente de montaña rusa y un adivino mecánico les ofrece a uno solo la oportunidad de volver a la vida.', 'Musical / Comedia negra', 'Canadá', 2008),
    ('Siete veces adiós', 'Siete veces adiós', 'Un recorrido musical por las etapas de una relación de pareja en el siglo XXI, narrado por un grupo de artistas que personifican el amor.', 'Musical / Romance', 'México', 2022),
    ('Mentiras, el Musical', 'Mentiras, el Musical', 'Cuatro mujeres coinciden en el funeral de Emmanuel Mijares y descubren entre grandes éxitos de los años 80 que todas fueron engañadas por él.', 'Musical / Comedia', 'México', 2009),
    ('Mentidrags', 'Mentidrags', 'Versión drag del fenómeno musical Mentiras, donde el asesinato de un galán convoca a cuatro mujeres a la lectura de un testamento entre glamour y música ochentera.', 'Musical / Drag / Comedia', 'México', 2020),
    ('Asesinato para dos', 'Asesinato para dos', 'Un oficial de policía debe resolver el asesinato de un famoso novelista en una mansión llena de sospechosos; solo dos actores interpretan a todos los personajes y tocan el piano en vivo.', 'Comedia musical / Misterio', 'Estados Unidos', 2011),
    ('Carrie, el Musical', 'Carrie, el Musical', 'Carrie White, una adolescente tímida y acosada por su madre fanática y sus compañeros de escuela, descubre que posee poderes telequinéticos.', 'Musical / Terror', 'Estados Unidos', 1988),
    ('Buena Vista Social Club, El Musical', 'Buena Vista Social Club, El Musical', 'Recorrido por la historia musical de La Habana y la reunión de legendarios músicos cubanos que dieron vida al icónico álbum homónimo.', 'Musical / Drama biográfico', 'Estados Unidos', 2023),
    ('Nuestra Isla (Islander the Musical)', 'Nuestra Isla (Islander the Musical)', 'En una pequeña isla que está a punto de ser evacuada, una joven llamada Eilidh descubre una mítica ballena que cambia su destino.', 'Musical / Fantasía', 'Reino Unido', 2019),
    ('Prima Facie', 'Prima Facie', 'Tessa, una brillante abogada defensora especializada en casos de agresión sexual, ve cómo sus certezas sobre el sistema legal se derrumban cuando ella misma se convierte en víctima.', 'Drama / Monólogo', 'Australia', 2019),
    ('Ángeles en América', 'Ángeles en América', 'Épica teatral ambientada en el Nueva York de los años 80 que entrelaza política, religión, amor y supervivencia durante la crisis del sida.', 'Drama', 'Estados Unidos', 1991),
    ('La niña, la barca y el canario', 'La niña, la barca y el canario', 'Obra poética y conmovedora de Maribel Carrasco sobre el duelo, la infancia, la memoria y la despedida.', 'Drama / Contemporáneo', 'México', 2025),
    ('Equus', 'Equus', 'Un psiquiatra intenta comprender qué llevó a un adolescente aparentemente común a cegar de manera violenta a seis caballos en un establo.', 'Drama psicológico', 'Reino Unido', 1973),
    ('Anatomía de un suicidio', 'Anatomía de un suicidio', 'La vida de tres generaciones de mujeres —madre, hija y nieta— se desarrolla de manera simultánea en escena, revelando cómo el trauma y la salud mental se heredan.', 'Drama contemporáneo', 'Reino Unido', 2017),
    ('La danza que sueña la tortuga', 'La danza que sueña la tortuga', 'Una familia enfrenta sus silencios, afectos y el paso del tiempo alrededor de una presencia tan frágil como simbólica.', 'Drama / Comedia dramática', 'México', 2025),
    ('Django con la soga al cuello', 'Django con la soga al cuello', 'Un dramaturgo lucha por escribir una obra optimista mientras su personaje principal, Django, está sumido en la depresión; contada con títeres, miniaturas y cámaras en vivo.', 'Comedia negra / Títeres', 'México', 2023),
    ('El peso de las hormigas', 'El peso de las hormigas', 'Jeanne y Olivier, dos adolescentes desencantados, se enfrentan en unas elecciones escolares y descubren que incluso en los espacios pequeños se puede transformar la mirada sobre el mundo.', 'Drama juvenil / Sátira', 'Canadá', 2017),
    ('Dani y el profundo mar azul', 'Dani y el profundo mar azul', 'Dos desconocidos solitarios y violentos se encuentran en un bar del Bronx y, a lo largo de una noche intensa, descubren la posibilidad de la redención y el afecto.', 'Drama', 'Estados Unidos', 1984),
    ('Vértebra', 'Vértebra', 'Unipersonal de corte visceral e íntimo que explora el cuerpo, la memoria y la fragilidad humana.', 'Unipersonal / Drama', 'México', 2025),
    ('La visita del ángel', 'La visita del ángel', 'En la obra de Vicente Leñero, una familia se enfrenta a secretos del pasado, culpas y tensiones cotidianas ante la presencia de un misterioso visitante.', 'Drama', 'México', 1981),
    ('La cumbia del pantano', 'La cumbia del pantano', 'Una familia rural se reúne para lidiar con conflictos viejos y nuevos, entre el humor ácido, la violencia cotidiana y la música.', 'Drama / Comedia negra', 'México', 2025),
    ('Yo soy mi propia esposa', 'Yo soy mi propia esposa', 'Un solo actor interpreta decenas de personajes para narrar la extraordinaria vida real de Charlotte von Mahlsdorf, una mujer transgénero que sobrevivió al nazismo y al comunismo en Berlín.', 'Drama biográfico / Monólogo', 'Estados Unidos', 2003),
    ('Puras cosas maravillosas', 'Puras cosas maravillosas', 'Un niño crea una lista con todo lo que hace que valga la pena vivir para animar a su madre con depresión, involucrando directamente al público en el relato.', 'Comedia dramática / Monólogo', 'Reino Unido', 2013),
    ('El método Grönholm', 'El método Grönholm', 'Cuatro aspirantes a un alto puesto ejecutivo se someten a una despiadada prueba de selección de personal donde la ética y la dignidad son puestas a prueba.', 'Comedia / Sátira', 'España', 2003),
    ('Los monólogos de la vagina', 'Los monólogos de la vagina', 'Pieza icónica basada en entrevistas a cientos de mujeres que aborda con humor, franqueza y emoción la sexualidad, la identidad y la violencia femenina.', 'Comedia dramática / Testimonial', 'Estados Unidos', 1996),
    ('El juego que todos jugamos', 'El juego que todos jugamos', 'Reflexión teatral sobre las relaciones humanas, los roles sociales y los juegos psicológicos que las personas interpretan en su vida diaria.', 'Comedia dramática', 'México', 1970),
    ('Como quieras... ¡Perro ámame!', 'Como quieras... ¡Perro ámame!', 'Comedia musical romántica sobre las confusiones, los encuentros y los desencuentros amorosos de una pareja moderna.', 'Comedia musical', 'México', 2016),
    ('Misantropías', 'Misantropías', 'Homenaje a Héctor Mendoza que dialoga con El misántropo de Molière, explorando la hipocresía social, el deseo y las contradicciones del ser humano.', 'Drama / Clásico adaptado', 'México', 2026),
    ('El diccionario', 'El diccionario', 'Retrato de María Moliner, la bibliotecaria y lexicógrafa española que dedicó años a escribir en solitario su célebre Diccionario de uso del español.', 'Drama biográfico', 'España', 2012),
    ('Rose', 'Rose', 'Una mujer judía de ochenta años repasa su vida, desde su infancia en Ucrania hasta su llegada a Estados Unidos, con humor, memoria y lucidez.', 'Monólogo / Drama', 'Reino Unido', 1999),
    ('Electra (Proyecto Espiral: Capítulo III)', 'Electra (Proyecto Espiral: Capítulo III)', 'Relectura de la tragedia de Sófocles que explora el sufrimiento, el deseo de justicia y la obsesión por la venganza ante el asesinato de Agamenón.', 'Tragedia clásica', 'Grecia', -410),
    ('Dios le guarde su hora', 'Dios le guarde su hora', 'Una misionera en la Sierra Tarahumara emprende el camino a Yoquivo, atraída por el llanto de una mujer que nadie más logra escuchar.', 'Drama contemporáneo', 'México', 2026),
    ('La casa de Bernarda Alba', 'La casa de Bernarda Alba', 'Tras la muerte de su segundo esposo, Bernarda Alba impone un riguroso luto de ocho años a sus cinco hijas, desatando pasiones reprimidas y tragedia.', 'Drama / Clásico', 'España', 1945),
    ('El zoológico de cristal', 'El zoológico de cristal', 'En un departamento de San Luis, una madre posesiva busca desesperadamente un pretendiente para su hija tímida mientras su hijo sueña con escapar.', 'Drama clásico', 'Estados Unidos', 1944),
    ('Las Leonas', 'Las Leonas', 'Comedia que reúne a mujeres fuertes y decididas para reflexionar entre risas sobre la independencia, el empoderamiento y las relaciones personales.', 'Comedia', 'México', 2024),
    ('La Nota', 'La Nota', 'Comedia de enredos y situaciones cotidianas ambientada en el Teatro Libanés.', 'Comedia', 'México', 2026),
    ('Un mundo después del mundo', 'Un mundo después del mundo', 'En un refugio bajo tierra, Vela y Sil luchan por resistir el olvido en un mundo postapocalíptico donde el futuro parece haberse extinguido.', 'Drama / Ciencia ficción', 'México', 2026),
    ('Bichofue', 'Bichofue', 'Arturo se adentra en un laberinto de emociones donde el miedo a la pérdida y la fragilidad de la memoria se entrelazan mientras cuida a su abuela con Alzheimer.', 'Drama', 'México', 2026),
    ('El mar enamorado', 'El mar enamorado', 'Experiencia sensorial e inmersiva para la primera infancia que narra la historia de un Mar que anhela unirse a la Luna.', 'Teatro infantil / Inmersivo', 'México', 2026),
    ('Monólogos de la lonja', 'Monólogos de la lonja', 'Espectáculo de cabaret que aborda con humor irreverente, crítica social y música los estereotipos corporales y la gordofobia.', 'Cabaret / Sátira', 'México', 2025),
    ('Eurídice, según Eurídice', 'Eurídice, según Eurídice', 'Relectura musical contemporánea del mito clásico de Orfeo y Eurídice contada desde la perspectiva de ella.', 'Musical / Drama', 'México', 2025),
    ('Labio de liebre', 'Labio de liebre', 'Salvo Castello, un antiguo paramilitar exiliado en un país frío, recibe en su casa la inesperada visita de una familia que lo obliga a confrontar su pasado.', 'Drama / Contemporáneo', 'Colombia', 2015),
    ('Busco al hombre de mi vida, marido ya tuve', 'Busco al hombre de mi vida, marido ya tuve', 'Tres mujeres de distintas edades intentan rehacer su vida amorosa después de separarse, compartiendo con humor sus anécdotas.', 'Comedia', 'Argentina', 2002)
) AS v(title_es, title_en, synopsis_es, genre, origin_country, premiere_year)
WHERE NOT EXISTS (
    SELECT 1 FROM "plays" p
    WHERE p."title_es" = v.title_es
);

-- --- seed_plays_usa_uk_2026 ---
-- Seed de obras (plays): producciones de teatro en EE. UU. y Reino Unido 2026
-- El documento fuente está en inglés: title_es y title_en reciben el mismo título original,
-- synopsis_en recibe la sinopsis y synopsis_es queda NULL.
-- Idempotente: omite filas cuyo (title_en) ya exista en "plays".
INSERT INTO "plays" ("title_es", "title_en", "synopsis_en", "genre", "origin_country", "premiere_year")
SELECT v.title, v.title, v.synopsis_en, v.genre, v.origin_country, v.premiere_year
FROM (VALUES
    ('Schmigadoon!', 'Based on the hit TV series, a couple takes a backpacking trip to mend their relationship and magically discovers a town trapped in a Golden Age Broadway musical.', 'Musical / Comedy', 'United States', 2026),
    ('The Lost Boys, A New Musical', 'Based on the 1987 film, two brothers move to a California coastal town only to discover it is a haven for vampires.', 'Musical / Horror-Comedy', 'United States', 2026),
    ('Liberation', 'Bess Wohl''s play follows a group of women in 1970s Ohio gathering in a consciousness-raising group to spark a personal and political revolution.', 'Drama', 'United States', 2025),
    ('Death of a Salesman', 'Joe Mantello''s acclaimed 2026 Broadway revival of Arthur Miller''s classic tragedy about aging traveling salesman Willy Loman and his family.', 'Drama / Revival', 'United States', 1949),
    ('Ragtime', 'Ahrens and Flaherty''s sweeping musical following three interconnected families—an African American pianist, a wealthy white family, and a Jewish immigrant—in early 20th-century America.', 'Musical / Drama', 'United States', 1998),
    ('Cats: The Jellicle Ball', 'A vibrant ballroom-culture reimagining of Andrew Lloyd Webber''s classic musical, bringing the Jellicle cats into the world of NYC drag and voguing.', 'Musical / Revival', 'United Kingdom', 1981),
    ('Giant', 'Mark Rosenblatt''s drama exploring a real-life scandal that threatened the legacy of beloved children''s author Roald Dahl.', 'Drama / Biographical', 'United Kingdom', 2024),
    ('Oedipus', 'Robert Icke''s modern, high-tension adaptation of Sophocles'' tragedy reimagined as a gripping election-night political thriller.', 'Tragedy / Adaptation', 'Greece', -429),
    ('Becky Shaw', 'Gina Gionfriddo''s razor-sharp dark comedy about a blind date arranged by a newlywed couple that spirals spectacularly out of control.', 'Dark Comedy', 'United States', 2008),
    ('Fallen Angels', 'Noël Coward''s sparkling comedy of manners following two married best friends who get tipsy while awaiting the return of a former lover.', 'Comedy / Revival', 'United Kingdom', 1925),
    ('Two Strangers (Carry a Cake Across New York)', 'An upbeat British-American romantic comedy musical about a naive Brit and a cynical New Yorker forced to spend a chaotic wedding weekend together.', 'Musical / Romantic Comedy', 'United Kingdom', 2023),
    ('Titanique', 'A hilarious parody musical that reimagines the story of Titanic through the iconic catalog of Céline Dion.', 'Musical / Parody', 'United States', 2022),
    ('The Balusters', 'A contemporary drama examining family secrets, community politics, and generational conflict.', 'Drama', 'United States', 2026),
    ('Little Bear Ridge Road', 'A poignant dark comedy about an aunt and nephew reconnecting in an isolated Idaho town during the pandemic.', 'Drama / Dark Comedy', 'United States', 2024),
    ('Marjorie Prime', 'Jordan Harrison''s thought-provoking play about an aging woman whose family hires an AI companion resembling her late husband.', 'Drama / Sci-Fi', 'United States', 2014),
    ('Joe Turner''s Come and Gone', 'August Wilson''s celebrated drama set in a 1911 Pittsburgh boardinghouse populated by Black Americans searching for lost family and identity.', 'Drama / Revival', 'United States', 1986),
    ('Chess', 'A high-stakes Cold War musical about a love triangle between two rival chess grandmasters and a fiercely independent woman.', 'Musical / Drama', 'United Kingdom', 1984),
    ('Richard O''Brien''s The Rocky Horror Show', 'The iconic sci-fi rock musical following a newly engaged couple stranded at the castle of eccentric alien scientist Dr. Frank-N-Furter.', 'Musical / Comedy-Horror', 'United Kingdom', 1973),
    ('Mamma Mia!', 'A sun-drenched jukebox musical built around ABBA''s hits, following a young bride-to-be trying to discover which of three men is her father.', 'Musical / Jukebox', 'United Kingdom', 1999),
    ('The Queen of Versailles', 'A musical adaptation of the documentary following billionaire Jackie Siegel as she attempts to build the largest private home in America.', 'Musical / Comedy-Drama', 'United States', 2024),
    ('Dog Day Afternoon', 'A gripping stage adaptation of the infamous 1972 Brooklyn bank heist that turned into a media circus.', 'Drama / Thriller', 'United States', 2026),
    ('The Fear of 13', 'A dramatic adaptation of the true story of Nick Yarris, a death row inmate who petitioned the court to be executed after 22 years.', 'Drama / Biographical', 'United Kingdom', 2024),
    ('Bug', 'Tracy Letts'' psychological thriller about a lonely waitress and a paranoid drifter trapped in a motel room descending into delusion.', 'Thriller / Drama', 'United States', 1996),
    ('Proof', 'David Auburn''s Pulitzer-winning drama about a brilliant young woman grappling with her late mathematician father''s legacy and mental illness.', 'Drama / Revival', 'United States', 2000),
    ('Beaches', 'A heartfelt musical adaptation tracing the lifelong, complex friendship between two women from wildly different backgrounds.', 'Musical / Drama', 'United States', 2014),
    ('Paddington The Musical', 'The beloved bear from Peru arrives in London and wins over the Brown family in a joyful, heartwarming West End musical.', 'Musical / Family', 'United Kingdom', 2025),
    ('Punch', 'James Graham''s gripping drama based on the true story of Jacob Dunne, whose impulsive mistake leads to an unexpected path toward restorative justice.', 'Drama', 'United Kingdom', 2024),
    ('All My Sons', 'Ivo van Hove''s stark revival of Arthur Miller''s tragedy about a wartime manufacturer whose terrible secret destroys his family.', 'Drama / Revival', 'United States', 1947),
    ('Kenrex', 'Jack Holden and Ed Stambollouian''s thrilling true-crime solo play about the small Missouri town that took justice into its own hands.', 'Drama / Thriller', 'United Kingdom', 2024),
    ('Oh, Mary!', 'Cole Escola''s wildly irreverent dark comedy imagining Mary Todd Lincoln as a frustrated cabaret performer dreaming of escape.', 'Comedy / Satire', 'United States', 2024),
    ('Into the Woods', 'Jordan Fein''s acclaimed London revival of Stephen Sondheim''s fairy-tale musical exploring the dark consequences of getting what you wish for.', 'Musical / Revival', 'United States', 1987),
    ('Evita', 'Andrew Lloyd Webber and Tim Rice''s iconic musical chronicling the meteoric rise and fall of Argentina''s Eva Perón.', 'Musical / Biographical', 'United Kingdom', 1978),
    ('The Producers', 'Mel Brooks'' uproarious musical comedy about a washed-up producer and an anxious accountant scheming to make millions with a guaranteed Broadway flop.', 'Musical / Comedy', 'United States', 2001),
    ('Stereophonic', 'David Adjmi''s Tony-winning drama set inside a 1976 recording studio as an up-and-coming rock band records an album—and nearly tears itself apart.', 'Drama / Music', 'United States', 2023),
    ('Good Night, Oscar', 'A sharp, poignant play capturing a legendary 1958 late-night TV appearance by brilliant, troubled pianist and wit Oscar Levant.', 'Drama / Biographical', 'United States', 2022),
    ('Arcadia', 'Tom Stoppard''s celebrated play jumping between 1809 and the present day at an English country house, linking mathematics, romance, and literary mystery.', 'Drama / Revival', 'United Kingdom', 1993),
    ('The Seagull', 'Anton Chekhov''s classic tragicomedy about unrequited love, artistic ambition, and generational rivalry at a lakeside estate.', 'Drama / Classic', 'Russia', 1896),
    ('Much Ado About Nothing', 'Shakespeare''s sparkling romantic comedy featuring the sharp-witted sparring of Beatrice and Benedick.', 'Comedy / Classic', 'United Kingdom', 1600),
    ('The Comedy About Spies', 'Mischief Theatre''s slapstick Cold War farce about rogue agents, stolen files, and escalating chaos in 1960s London.', 'Comedy / Farce', 'United Kingdom', 2025),
    ('Every Brilliant Thing', 'A deeply moving, interactive solo show about a person compiling a list of everything worth living for to cheer up their depressed mother.', 'Drama / Solo Show', 'United Kingdom', 2013),
    ('Paranormal Activity', 'A chilling stage adaptation of the hit horror franchise bringing supernatural suspense and illusions live to the West End.', 'Horror / Thriller', 'United States', 2024),
    ('The Great Gatsby - A New Musical', 'A lavish musical adaptation of F. Scott Fitzgerald''s classic Jazz Age novel of obsession, wealth, and the elusive American Dream.', 'Musical / Drama', 'United States', 2023),
    ('Brigadoon', 'Lerner and Loewe''s classic musical fantasy about two American tourists who stumble upon a magical Scottish village that appears only once a century.', 'Musical / Fantasy', 'United States', 1947),
    ('The Unlikely Pilgrimage of Harold Fry', 'A touching musical adaptation of Rachel Joyce''s novel about a retired man who sets out on a spontaneous 600-mile walk across England.', 'Musical / Drama', 'United Kingdom', 2025),
    ('Inter Alia', 'Suzie Miller''s razor-sharp legal drama following a fierce Crown Court judge whose career and family life collide.', 'Drama', 'United Kingdom', 2025),
    ('1536', 'Ava Pickett''s lively, darkly funny historical drama capturing the gossip and anxiety of three women in rural England as Anne Boleyn awaits execution.', 'Historical Drama', 'United Kingdom', 2025),
    ('The Glass Menagerie', 'Tennessee Williams'' poetic memory play about an overbearing Southern mother, her fragile daughter, and her restless son dreaming of escape.', 'Drama / Classic', 'United States', 1944),
    ('American Psycho', 'A stylish musical satire based on Bret Easton Ellis'' novel, set amid the excess and darkness of 1980s Wall Street.', 'Musical / Dark Satire', 'United Kingdom', 2013),
    ('Here We Are', 'Stephen Sondheim''s final musical, inspired by Luis Buñuel films, following a group of wealthy friends trapped at an increasingly surreal dinner party.', 'Musical / Surrealist Comedy', 'United States', 2023),
    ('The Boy at the Back of the Class', 'A heartwarming adaptation of Onjali Q. Raúf''s novel about schoolchildren who rally to help a new classmate who is a Syrian refugee.', 'Family / Drama', 'United Kingdom', 2024)
) AS v(title, synopsis_en, genre, origin_country, premiere_year)
WHERE NOT EXISTS (
    SELECT 1 FROM "plays" p
    WHERE p."title_en" = v.title
);

