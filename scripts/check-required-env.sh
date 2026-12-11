#!/usr/bin/env bash
# Fails the build when a required environment variable is unset or empty.
# Usage: bash scripts/check-required-env.sh [VAR_NAME ...]
# With no arguments, checks the default list below.

DEFAULT_VARS=(
  NEXT_PUBLIC_COGNITO_USER_POOL_ID
  NEXT_PUBLIC_COGNITO_CLIENT_ID
  COGNITO_REGION
  COGNITO_USER_POOL_ID
  S3_MEDIA_BUCKET
  S3_MEDIA_REGION
  S3_CARDS_BUCKET
  S3_CARDS_REGION
)

if [ "$#" -gt 0 ]; then
  VARS=("$@")
else
  VARS=("${DEFAULT_VARS[@]}")
fi

missing=0
for name in "${VARS[@]}"; do
  if [ -z "${!name:-}" ]; then
    echo "Missing required variable: ${name}"
    missing=1
  fi
done

exit "$missing"
