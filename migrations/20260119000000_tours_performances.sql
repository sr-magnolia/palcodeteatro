-- Tours (giras) and individual performances (funciones).
--
-- A "production" is already one run of a play in one theater/city between two dates
-- (what the business calls a season). A tour groups several productions of the same
-- play (one per stop); a performance is one show on a date and time inside a production.

-- CreateEnum
CREATE TYPE "ProductionStatus" AS ENUM ('scheduled', 'cancelled');
CREATE TYPE "PerformanceStatus" AS ENUM ('available', 'sold_out', 'cancelled');

-- Theaters: IANA time zone (e.g. "America/Mexico_City"), used to read and show performance times.
ALTER TABLE "theaters" ADD COLUMN "timezone" TEXT;

-- CreateTable
CREATE TABLE "tours" (
    "id" SERIAL NOT NULL,
    "play_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "start_date" DATE,
    "end_date" DATE,
    "status" "ProductionStatus" NOT NULL DEFAULT 'scheduled',
    "created_by_sub" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "tours_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "tours_dates_check" CHECK ("start_date" IS NULL OR "end_date" IS NULL OR "end_date" >= "start_date")
);
CREATE INDEX "tours_play_id_idx" ON "tours"("play_id");
ALTER TABLE "tours" ADD CONSTRAINT "tours_play_id_fkey" FOREIGN KEY ("play_id") REFERENCES "plays"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Productions: tour membership, cancellation and ticketing.
ALTER TABLE "productions"
    ADD COLUMN "tour_id" INTEGER,
    ADD COLUMN "tour_order" INTEGER,
    ADD COLUMN "status" "ProductionStatus" NOT NULL DEFAULT 'scheduled',
    ADD COLUMN "ticket_url" TEXT,
    ADD COLUMN "price_min" DECIMAL(10,2),
    ADD COLUMN "price_max" DECIMAL(10,2),
    ADD COLUMN "currency" VARCHAR(3);
ALTER TABLE "productions" ADD CONSTRAINT "productions_price_check" CHECK (
    ("price_min" IS NULL OR "price_min" >= 0)
    AND ("price_max" IS NULL OR "price_max" >= 0)
    AND ("price_min" IS NULL OR "price_max" IS NULL OR "price_max" >= "price_min")
);
CREATE INDEX "productions_tour_id_idx" ON "productions"("tour_id");
CREATE INDEX "productions_play_id_idx" ON "productions"("play_id");
CREATE INDEX "productions_theater_id_idx" ON "productions"("theater_id");
-- A tour stop can outlive its tour record: deleting a tour only detaches its stops.
ALTER TABLE "productions" ADD CONSTRAINT "productions_tour_id_fkey" FOREIGN KEY ("tour_id") REFERENCES "tours"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateTable
CREATE TABLE "performances" (
    "id" SERIAL NOT NULL,
    "production_id" INTEGER NOT NULL,
    "starts_at" TIMESTAMPTZ(3) NOT NULL,
    "hall" TEXT,
    "status" "PerformanceStatus" NOT NULL DEFAULT 'available',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "performances_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "performances_production_id_starts_at_key" ON "performances"("production_id", "starts_at");
CREATE INDEX "performances_starts_at_idx" ON "performances"("starts_at");
ALTER TABLE "performances" ADD CONSTRAINT "performances_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Time zones for the theaters already seeded; any other theater stays NULL until an admin sets it.
UPDATE "theaters" SET "timezone" = CASE
    WHEN "country" = 'United Kingdom' THEN 'Europe/London'
    WHEN "country" = 'México' AND "city" = 'Cancún' THEN 'America/Cancun'
    WHEN "country" = 'México' AND "city" IN ('Tijuana', 'Mexicali', 'Ensenada') THEN 'America/Tijuana'
    WHEN "country" = 'México' AND "city" = 'Chihuahua' THEN 'America/Chihuahua'
    WHEN "country" = 'México' AND "city" = 'Hermosillo' THEN 'America/Hermosillo'
    WHEN "country" = 'México' AND "city" IN ('Culiacán', 'Mazatlán', 'La Paz', 'Tepic') THEN 'America/Mazatlan'
    WHEN "country" = 'México' THEN 'America/Mexico_City'
    WHEN "country" = 'USA' AND "city" = 'Louisville' THEN 'America/Kentucky/Louisville'
    WHEN "country" = 'USA' AND "city" IN ('Atlanta', 'Boston', 'Brooklyn', 'Cambridge', 'Cleveland', 'East Haddam',
        'Millburn', 'New Haven', 'New York', 'Philadelphia', 'Princeton', 'Washington D.C.') THEN 'America/New_York'
    WHEN "country" = 'USA' AND "city" IN ('Chicago', 'Dallas', 'Houston', 'Milwaukee', 'Minneapolis') THEN 'America/Chicago'
    WHEN "country" = 'USA' AND "city" = 'Denver' THEN 'America/Denver'
    WHEN "country" = 'USA' AND "city" IN ('Ashland', 'Berkeley', 'Costa Mesa', 'Culver City', 'La Jolla', 'Los Angeles',
        'Pasadena', 'San Diego', 'San Francisco', 'Seattle') THEN 'America/Los_Angeles'
    ELSE NULL
END
WHERE "timezone" IS NULL;

-- Server-only access, same as every other table (see 20260101000000_server_only_access.sql).
ALTER TABLE public.tours ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.tours FROM anon, authenticated;
ALTER TABLE public.performances ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.performances FROM anon, authenticated;
