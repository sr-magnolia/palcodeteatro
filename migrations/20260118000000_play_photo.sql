-- Poster image of a play (S3 object key; private bucket, served via pre-signed URL).
ALTER TABLE "plays" ADD COLUMN "photo_key" TEXT;
