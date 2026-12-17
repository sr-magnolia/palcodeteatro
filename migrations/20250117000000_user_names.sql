-- Moved from prisma/migrations/20250117000000_user_names/migration.sql (Prisma schema history).
-- AlterTable
ALTER TABLE "users" ADD COLUMN     "first_name" TEXT,
ADD COLUMN     "last_name" TEXT;
