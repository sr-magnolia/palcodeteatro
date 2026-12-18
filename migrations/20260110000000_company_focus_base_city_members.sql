-- Company profile fields and producer membership.
-- focus / base_city are optional; a producer can update a company only if listed in company_members.
ALTER TABLE "companies" ADD COLUMN "focus" TEXT,
ADD COLUMN "base_city" TEXT;

-- CreateTable
CREATE TABLE "company_members" (
    "user_id" INTEGER NOT NULL,
    "company_id" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "company_members_pkey" PRIMARY KEY ("user_id","company_id")
);

-- CreateIndex
CREATE INDEX "company_members_company_id_idx" ON "company_members"("company_id");

-- AddForeignKey
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "company_members" ADD CONSTRAINT "company_members_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Server-only access, same as every other table (see 20260101000000_server_only_access.sql).
ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.company_members FROM anon, authenticated;
