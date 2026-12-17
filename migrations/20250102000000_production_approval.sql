-- Moved from prisma/migrations/20250102000000_production_approval/migration.sql (Prisma schema history).
-- CreateEnum
CREATE TYPE "ApprovalStatus" AS ENUM ('pending', 'approved', 'rejected');

-- AlterTable
ALTER TABLE "productions" ADD COLUMN     "approval_status" "ApprovalStatus" NOT NULL DEFAULT 'approved',
ADD COLUMN     "created_by_sub" TEXT;
