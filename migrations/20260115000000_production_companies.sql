-- A production can be made by several companies (e.g. "Mentiras" by Gou and Late).
-- Replaces productions.company_id with the production_companies join table.
CREATE TABLE "production_companies" (
    "production_id" INTEGER NOT NULL,
    "company_id" INTEGER NOT NULL,
    CONSTRAINT "production_companies_pkey" PRIMARY KEY ("production_id","company_id")
);

CREATE INDEX "production_companies_company_id_idx" ON "production_companies"("company_id");

ALTER TABLE "production_companies" ADD CONSTRAINT "production_companies_production_id_fkey" FOREIGN KEY ("production_id") REFERENCES "productions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "production_companies" ADD CONSTRAINT "production_companies_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep the existing single-company links.
INSERT INTO "production_companies" ("production_id", "company_id")
SELECT "id", "company_id" FROM "productions" WHERE "company_id" IS NOT NULL;

ALTER TABLE "productions" DROP COLUMN "company_id";

-- Server-only access, same as every other table (see 20260101000000_server_only_access.sql).
ALTER TABLE public.production_companies ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.production_companies FROM anon, authenticated;