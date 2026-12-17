-- Moved from prisma/migrations/20250105000000_users_social/migration.sql (Prisma schema history).
-- CreateEnum
CREATE TYPE "UserRoleType" AS ENUM ('spectator', 'actor', 'producer', 'admin');
-- CreateEnum
CREATE TYPE "UiLanguage" AS ENUM ('es', 'en');
-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "cognito_sub" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "display_name" TEXT NOT NULL,
    "origin_country" TEXT,
    "ui_language" "UiLanguage" NOT NULL DEFAULT 'es',
    "review_language" "ReviewLanguage" NOT NULL DEFAULT 'es',
    "allow_actor_tracking" BOOLEAN NOT NULL DEFAULT false,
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
-- CreateIndex
CREATE UNIQUE INDEX "users_cognito_sub_key" ON "users"("cognito_sub");
-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");
-- CreateIndex
CREATE INDEX "user_roles_role_idx" ON "user_roles"("role");
-- CreateIndex
CREATE INDEX "follows_followee_id_idx" ON "follows"("followee_id");
-- CreateIndex
CREATE INDEX "lists_user_id_idx" ON "lists"("user_id");
-- CreateIndex
CREATE INDEX "list_items_production_id_idx" ON "list_items"("production_id");
-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
-- AddForeignKey
ALTER TABLE "user_roles" ADD CONSTRAINT "user_roles_verified_by_fkey" FOREIGN KEY ("verified_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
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

-- CheckConstraints (not expressible in Prisma schema)
ALTER TABLE "follows" ADD CONSTRAINT "follows_no_self_follow" CHECK ("follower_id" <> "followee_id");
