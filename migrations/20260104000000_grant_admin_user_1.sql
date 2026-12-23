-- Grants the admin role to the user with id 1. Safe to re-run, and a no-op if
-- that user does not exist yet.
INSERT INTO "user_roles" ("user_id", "role", "verified_at")
SELECT "id", 'admin', CURRENT_TIMESTAMP
FROM "users"
WHERE "id" = 1
ON CONFLICT ("user_id", "role") DO NOTHING;
