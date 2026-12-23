#!/usr/bin/env bash
# Amplify (Gen 3) service-side build. Called from amplify.jsonc `deploy.build`.
# The deployment provides the backend variables (AMPLIFY_BACKEND_URL,
# AMPLIFY_BACKEND_PUBLISHABLE_KEY, AMPLIFY_DATABASE_*) and the S3 integration's
# BUCKET_NAME / BUCKET_REGION. Required ones: scripts/check-required-env.sh.
# Database migrations live in migrations/ and are applied by `aws amplifygen3 deploy`.
set -euo pipefail
export AWS_REGION="${AWS_REGION:-us-west-2}"
# Regenerate the Prisma client (output: generated/prisma). Needs no database.
npx prisma generate --config prisma7.config.ts
# Fail early, naming every missing variable.
bash scripts/check-required-env.sh
# Expose runtime server vars to the SSR runtime (names only).
env | grep -E '^(AMPLIFY_|BUCKET_|DATABASE_POOL_MAX|S3_CARDS_PUBLIC_URL|APP_)' > .env.production || true
npm run build
# Pinned: 1.1.1 adds prerender-artifact routing rules that the edge rejects
# ("Routing rules contain 3 rule(s) the edge would not serve"). Re-test before bumping.
npx --yes @aws-amplifygen3/adapter-nextjs@1.1.0