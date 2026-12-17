#!/usr/bin/env bash
# Amplify (Gen 3) service-side build. Called from amplify.jsonc `deploy.build`.
# Requires the environment variables AMPLIFY_APP_ID and AMPLIFY_BRANCH (the Gen 2
# backend app ID and branch), set with `aws amplifygen3 var set ... --env <env>`.
# The Gen 2 backend must already be deployed by CI (ampx pipeline-deploy).
set -euo pipefail

: "${AMPLIFY_APP_ID:?AMPLIFY_APP_ID is not set (aws amplifygen3 var set AMPLIFY_APP_ID <id> --env <env>)}"
: "${AMPLIFY_BRANCH:?AMPLIFY_BRANCH is not set (aws amplifygen3 var set AMPLIFY_BRANCH <branch> --env <env>)}"

# The Gen 2 backend lives in us-west-2; the AWS SDK/CLI and ampx read these.
export AWS_REGION="${AWS_REGION:-us-west-2}"
export AWS_DEFAULT_REGION="$AWS_REGION"
# Regenerate the Prisma client (output: generated/prisma).
npx prisma generate --config prisma7.config.ts

# Turn the Gen 2 backend outputs into the app's environment variables.
npx ampx generate outputs --app-id "$AMPLIFY_APP_ID" --branch "$AMPLIFY_BRANCH"
node scripts/write-env-from-outputs.mjs .env.production

# Fail early when a required variable is missing (loads .env.production first).
set -a
. ./.env.production
set +a
bash scripts/check-required-env.sh

# Expose runtime server vars to the SSR runtime (names only; values come from `var set`).
env | grep -E '^(DATABASE_URL|DATABASE_POOL_MAX|NEXT_PUBLIC_|COGNITO_|S3_CARDS_|S3_MEDIA_|APP_)' >> .env.production || true

npm run build
npx @aws-amplifygen3/adapter-nextjs
