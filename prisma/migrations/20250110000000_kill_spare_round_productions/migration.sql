-- AlterTable
ALTER TABLE "kill_spare_rounds" ADD COLUMN "production_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[];
