-- Moved from prisma/migrations/20250101000000_init_schema/migration.sql (Prisma schema history).
-- CreateEnum
CREATE TYPE "PersonRole" AS ENUM ('actor', 'director', 'playwright', 'designer');

-- CreateTable
CREATE TABLE "plays" (
    "id" SERIAL NOT NULL,
    "title_es" TEXT NOT NULL,
    "title_en" TEXT NOT NULL,
    "synopsis_es" TEXT,
    "synopsis_en" TEXT,
    "genre" TEXT NOT NULL,
    "origin_country" TEXT NOT NULL,
    "premiere_year" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "plays_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "theaters" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "is_alternative_venue" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "theaters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "companies" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "country" TEXT NOT NULL,
    "verified" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productions" (
    "id" SERIAL NOT NULL,
    "play_id" INTEGER NOT NULL,
    "company_id" INTEGER,
    "country" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "theater_id" INTEGER,
    "start_date" TIMESTAMP(3),
    "end_date" TIMESTAMP(3),
    "language" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "productions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "persons" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "role" "PersonRole" NOT NULL,

    CONSTRAINT "persons_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "production_persons" (
    "production_id" INTEGER NOT NULL,
    "person_id" INTEGER NOT NULL,
    "character_name" TEXT,
    "role_in_production" TEXT,

    CONSTRAINT "production_persons_pkey" PRIMARY KEY ("production_id","person_id")
);

-- AddForeignKey
ALTER TABLE "productions" ADD CONSTRAINT "productions_play_id_fkey" FOREIGN KEY ("play_id") REFERENCES "plays"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productions" ADD CONSTRAINT "productions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productions" ADD CONSTRAINT "productions_theater_id_fkey" FOREIGN KEY ("theater_id") REFERENCES "theaters"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_persons" ADD CONSTRAINT "production_persons_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "production_persons" ADD CONSTRAINT "production_persons_person_id_fkey" FOREIGN KEY ("person_id") REFERENCES "persons"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
