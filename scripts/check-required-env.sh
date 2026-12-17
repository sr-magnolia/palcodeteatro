#!/usr/bin/env bash
# Fails the build when a required environment variable is unset or empty.
# Usage: bash scripts/check-required-env.sh [VAR_NAME ...]
# With no arguments, checks the default list below.
#   AMPLIFY_BACKEND_*: set by every deployment of an app with a backend.
#   BUCKET_*: set by the S3 integration connected to the environment.
DEFAULT_VARS=(
  AMPLIFY_BACKEND_URL
  AMPLIFY_BACKEND_PUBLISHABLE_KEY
  BUCKET_NAME
  BUCKET_REGION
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