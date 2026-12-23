-- One review per user per production, plus an "edited" marker.

ALTER TABLE "reviews" ADD COLUMN "edited_at" TIMESTAMP(3);

-- Existing duplicates: keep only the most recent review per (user_sub, production_id).
-- Categories, likes and reports of the deleted reviews are removed by ON DELETE CASCADE.
DELETE FROM "reviews" r
USING (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "user_sub", "production_id" ORDER BY "created_at" DESC, "id" DESC
  ) AS rn
  FROM "reviews"
) d
WHERE r."id" = d."id" AND d.rn > 1;

CREATE UNIQUE INDEX "reviews_user_sub_production_id_key" ON "reviews"("user_sub", "production_id");
