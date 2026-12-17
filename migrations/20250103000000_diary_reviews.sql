-- Moved from prisma/migrations/20250103000000_diary_reviews/migration.sql (Prisma schema history).
-- CreateEnum
CREATE TYPE "ReviewLanguage" AS ENUM ('es', 'en');

-- CreateEnum
CREATE TYPE "TemplateRole" AS ENUM ('spectator', 'artist', 'producer');

-- CreateEnum
CREATE TYPE "RegionTag" AS ENUM ('mx', 'us', 'intl');

-- CreateEnum
CREATE TYPE "ReviewCategoryType" AS ENUM ('text', 'performance', 'direction', 'scenography', 'costume', 'lighting', 'sound');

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


-- CheckConstraints (ranges not expressible in Prisma schema)
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_overall_score_range" CHECK ("overall_score" IS NULL OR ("overall_score" >= 0.5 AND "overall_score" <= 5));
ALTER TABLE "review_categories" ADD CONSTRAINT "review_categories_score_range" CHECK ("score" IS NULL OR ("score" BETWEEN 1 AND 5));
