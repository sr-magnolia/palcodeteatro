-- Who created and who last modified a theater (users.cognito_sub, same as productions.created_by_sub).
-- NULL for rows created before this change; updated_by_sub is NULL until the first edit.
ALTER TABLE "theaters" ADD COLUMN "created_by_sub" TEXT,
ADD COLUMN "updated_by_sub" TEXT;
