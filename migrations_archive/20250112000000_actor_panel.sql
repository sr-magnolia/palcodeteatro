-- Moved from prisma/migrations/20250112000000_actor_panel/migration.sql (Prisma schema history).
-- CreateEnum
CREATE TYPE "RecognitionType" AS ENUM ('public_thanks', 'badge', 'dm');

-- AlterTable
ALTER TABLE "persons" ADD COLUMN "user_id" INTEGER;

-- CreateTable
CREATE TABLE "artist_recognitions" (
    "id" SERIAL NOT NULL,
    "actor_user_id" INTEGER NOT NULL,
    "fan_user_id" INTEGER NOT NULL,
    "type" "RecognitionType" NOT NULL,
    "message" TEXT,
    "sent_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artist_recognitions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "persons_user_id_key" ON "persons"("user_id");

-- CreateIndex
CREATE INDEX "artist_recognitions_actor_user_id_sent_at_idx" ON "artist_recognitions"("actor_user_id", "sent_at");

-- CreateIndex
CREATE INDEX "artist_recognitions_fan_user_id_idx" ON "artist_recognitions"("fan_user_id");

-- AddForeignKey
ALTER TABLE "persons" ADD CONSTRAINT "persons_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_recognitions" ADD CONSTRAINT "artist_recognitions_actor_user_id_fkey" FOREIGN KEY ("actor_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "artist_recognitions" ADD CONSTRAINT "artist_recognitions_fan_user_id_fkey" FOREIGN KEY ("fan_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
