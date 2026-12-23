-- Moved from prisma/migrations/20250107000000_onboarding_preferences/migration.sql (Prisma schema history).
-- AlterTable
ALTER TABLE "users"
  ADD COLUMN "favorite_genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "main_region" "RegionTag",
  ADD COLUMN "home_city" TEXT,
  ADD COLUMN "onboarding_completed_at" TIMESTAMP(3);
