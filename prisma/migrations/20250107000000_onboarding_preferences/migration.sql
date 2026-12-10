-- AlterTable
ALTER TABLE "users"
  ADD COLUMN "favorite_genres" TEXT[] DEFAULT ARRAY[]::TEXT[],
  ADD COLUMN "main_region" "RegionTag",
  ADD COLUMN "home_city" TEXT,
  ADD COLUMN "onboarding_completed_at" TIMESTAMP(3);
