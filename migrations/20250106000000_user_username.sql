-- Moved from prisma/migrations/20250106000000_user_username/migration.sql (Prisma schema history).
-- AlterTable
ALTER TABLE "users" ADD COLUMN "username" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
