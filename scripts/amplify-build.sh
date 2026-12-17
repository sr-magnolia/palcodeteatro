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
# Regenerate the Prisma client (output: generated/prisma).
npx prisma generate --config prisma7.config.ts

# Fail with a clear message when the Gen 2 backend stack is missing (ampx only prints its help text).
# Skipped when the CLI is missing or the role cannot list stacks.
if command -v aws >/dev/null 2>&1 && STACKS="$(aws cloudformation list-stacks --region "$AWS_REGION" --query "StackSummaries[?starts_with(StackName,'amplify-${AMPLIFY_APP_ID}-') && StackStatus!='DELETE_COMPLETE'].StackName" --output text 2>/dev/null)"; then
  if [ -z "$STACKS" ]; then
    echo "Gen 2 backend not found for app $AMPLIFY_APP_ID in $AWS_REGION. Run: npx ampx pipeline-deploy --app-id $AMPLIFY_APP_ID --branch $AMPLIFY_BRANCH (or the deploy workflow)." >&2
    exit 1
  fi
fi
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
