-- Moved from prisma/migrations/20250110000000_kill_spare_round_productions/migration.sql (Prisma schema history).
-- AlterTable
ALTER TABLE "kill_spare_rounds" ADD COLUMN "production_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
