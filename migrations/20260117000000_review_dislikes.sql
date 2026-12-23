-- Dislikes: review_likes rows now carry a vote value (1 = like, -1 = dislike).
-- Existing rows are likes.
ALTER TABLE "review_likes" ADD COLUMN "value" SMALLINT NOT NULL DEFAULT 1;
ALTER TABLE "review_likes" ADD CONSTRAINT "review_likes_value_check" CHECK ("value" IN (1, -1));
