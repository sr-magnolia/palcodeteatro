-- Moved from prisma/migrations/20250113000000_producer_dashboard/migration.sql (Prisma schema history).
-- CreateEnum
CREATE TYPE "DynamicType" AS ENUM ('comeback_challenge', 'group_checkin', 'premiere_critic', 'season_marathon');

-- CreateEnum
CREATE TYPE "DynamicStatus" AS ENUM ('pending', 'active', 'paused', 'ended');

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

-- CreateIndex
CREATE INDEX "engagement_dynamics_production_id_status_idx" ON "engagement_dynamics"("production_id", "status");

-- CreateIndex
CREATE INDEX "dynamic_completions_dynamic_id_idx" ON "dynamic_completions"("dynamic_id");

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
