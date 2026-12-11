#!/usr/bin/env bash
# Delete the Legacy_User_Pool and Legacy_Buckets after the retention period.
#
# THIS SCRIPT IS DESTRUCTIVE. Safeguards:
#   1. Dry-run is the default. Nothing is deleted unless --confirm is passed.
#   2. Retention guard: --cutover-date YYYY-MM-DD is required and must be at
#      least 14 days in the past (Requirements 8.5, 11.7). The guard is
#      enforced in every mode, including dry-run, and cannot be overridden.
#   3. Active-resource guard: pass every resource still used by the app with
#      --active-user-pool-id / --active-bucket. The script refuses to run if a
#      deletion target matches one of them. With `referenceAuth` the Amplify
#      backend REUSES the Legacy_User_Pool, so that pool is normally active and
#      must not be deleted: the user pool is only handled when
#      --include-user-pool is passed.
#   4. Buckets are removed with `aws s3 rb --force`, which empties and deletes
#      them. Objects are NOT recoverable unless versioning/backups exist
#      elsewhere. Run scripts/migration/verify-s3-copy.sh first.
#
# Usage:
#   scripts/migration/delete-legacy-resources.sh \
#     --cutover-date YYYY-MM-DD \
#     --legacy-media-bucket <bucket> \
#     [--legacy-cards-bucket <bucket>] \
#     [--legacy-user-pool-id <pool-id> --include-user-pool] \
#     [--active-user-pool-id <pool-id>] [--active-bucket <bucket> ...] \
#     [--region <region>] [--dry-run] [--confirm]
#
# Options may also be provided as environment variables:
#   CUTOVER_DATE, LEGACY_MEDIA_BUCKET, LEGACY_CARDS_BUCKET,
#   LEGACY_USER_POOL_ID, ACTIVE_USER_POOL_ID, AWS_REGION
#
# If the legacy media and cards buckets are the same bucket, pass it once or
# pass the same name twice; it is listed and deleted only once.
#
# Examples:
#   # Preview (default, deletes nothing):
#   scripts/migration/delete-legacy-resources.sh --cutover-date 2025-01-15 \
#     --legacy-media-bucket old-media --active-bucket new-bucket
#   # Delete for real:
#   scripts/migration/delete-legacy-resources.sh --cutover-date 2025-01-15 \
#     --legacy-media-bucket old-media --active-bucket new-bucket --confirm

set -euo pipefail

RETENTION_DAYS=14

CUTOVER_DATE="${CUTOVER_DATE:-}"
LEGACY_MEDIA_BUCKET="${LEGACY_MEDIA_BUCKET:-}"
LEGACY_CARDS_BUCKET="${LEGACY_CARDS_BUCKET:-}"
LEGACY_USER_POOL_ID="${LEGACY_USER_POOL_ID:-}"
ACTIVE_USER_POOL_ID="${ACTIVE_USER_POOL_ID:-}"
REGION="${AWS_REGION:-}"
INCLUDE_USER_POOL=0
CONFIRM=0
ACTIVE_BUCKETS=()

usage() {
  sed -n '2,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'
}

die() {
  echo "Error: $*" >&2
  exit 1
}

while [ $# -gt 0 ]; do
  case "$1" in
    --cutover-date) CUTOVER_DATE="${2:-}"; shift 2 ;;
    --legacy-media-bucket) LEGACY_MEDIA_BUCKET="${2:-}"; shift 2 ;;
    --legacy-cards-bucket) LEGACY_CARDS_BUCKET="${2:-}"; shift 2 ;;
    --legacy-user-pool-id) LEGACY_USER_POOL_ID="${2:-}"; shift 2 ;;
    --include-user-pool) INCLUDE_USER_POOL=1; shift ;;
    --active-user-pool-id) ACTIVE_USER_POOL_ID="${2:-}"; shift 2 ;;
    --active-bucket) ACTIVE_BUCKETS+=("${2:-}"); shift 2 ;;
    --region) REGION="${2:-}"; shift 2 ;;
    --dry-run) CONFIRM=0; shift ;;
    --confirm) CONFIRM=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1 (use --help)" ;;
  esac
done

# --- Retention guard -------------------------------------------------------

[ -n "$CUTOVER_DATE" ] || die "--cutover-date YYYY-MM-DD is required"
[[ "$CUTOVER_DATE" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}$ ]] \
  || die "--cutover-date must have the format YYYY-MM-DD (got '$CUTOVER_DATE')"

# Seconds since epoch for 00:00 UTC of a YYYY-MM-DD date (GNU date, then BSD date).
date_to_epoch() {
  date -u -d "$1 00:00:00" +%s 2>/dev/null \
    || date -u -j -f "%Y-%m-%d %H:%M:%S" "$1 00:00:00" +%s 2>/dev/null \
    || return 1
}

CUTOVER_EPOCH="$(date_to_epoch "$CUTOVER_DATE")" \
  || die "--cutover-date '$CUTOVER_DATE' is not a valid calendar date"
# Reject dates that the parser silently normalised (for example 2025-02-31).
if date -u -d "@$CUTOVER_EPOCH" +%Y-%m-%d >/dev/null 2>&1; then
  NORMALISED="$(date -u -d "@$CUTOVER_EPOCH" +%Y-%m-%d)"
else
  NORMALISED="$(date -u -r "$CUTOVER_EPOCH" +%Y-%m-%d)"
fi
[ "$NORMALISED" = "$CUTOVER_DATE" ] \
  || die "--cutover-date '$CUTOVER_DATE' is not a valid calendar date"

TODAY_EPOCH="$(date_to_epoch "$(date -u +%Y-%m-%d)")" || die "Cannot compute today's date"
ELAPSED_DAYS=$(( (TODAY_EPOCH - CUTOVER_EPOCH) / 86400 ))

if [ "$ELAPSED_DAYS" -lt "$RETENTION_DAYS" ]; then
  if [ "$ELAPSED_DAYS" -lt 0 ]; then
    die "Cutover date $CUTOVER_DATE is in the future. Refusing to run."
  fi
  die "Retention guard: only ${ELAPSED_DAYS} day(s) since Cutover ($CUTOVER_DATE); at least ${RETENTION_DAYS} are required. Refusing to run."
fi

# --- Target validation -----------------------------------------------------

[ -n "$LEGACY_MEDIA_BUCKET" ] || [ -n "$LEGACY_CARDS_BUCKET" ] || [ "$INCLUDE_USER_POOL" -eq 1 ] \
  || die "Nothing to delete: pass --legacy-media-bucket, --legacy-cards-bucket or --include-user-pool"

if [ "$INCLUDE_USER_POOL" -eq 1 ]; then
  [ -n "$LEGACY_USER_POOL_ID" ] || die "--include-user-pool requires --legacy-user-pool-id"
  [ -n "$ACTIVE_USER_POOL_ID" ] \
    || die "--include-user-pool requires --active-user-pool-id (the pool the app uses now), to prove they differ"
  [ "$LEGACY_USER_POOL_ID" != "$ACTIVE_USER_POOL_ID" ] \
    || die "Legacy user pool $LEGACY_USER_POOL_ID is the pool the app uses now (referenceAuth). Refusing to delete it."
fi

# De-duplicate bucket targets (media and cards may be the same bucket).
BUCKETS=()
for b in "$LEGACY_MEDIA_BUCKET" "$LEGACY_CARDS_BUCKET"; do
  [ -n "$b" ] || continue
  dup=0
  for existing in ${BUCKETS[@]+"${BUCKETS[@]}"}; do
    [ "$existing" = "$b" ] && dup=1
  done
  [ "$dup" -eq 1 ] || BUCKETS+=("$b")
done

for b in ${BUCKETS[@]+"${BUCKETS[@]}"}; do
  for a in ${ACTIVE_BUCKETS[@]+"${ACTIVE_BUCKETS[@]}"}; do
    [ "$b" != "$a" ] || die "Bucket $b is listed as active (--active-bucket). Refusing to delete it."
  done
done

REGION_ARGS=()
if [ -n "$REGION" ]; then
  REGION_ARGS=(--region "$REGION")
fi

# --- Plan ------------------------------------------------------------------

if [ "$CONFIRM" -eq 1 ]; then
  echo "MODE: DELETE (--confirm passed)"
else
  echo "MODE: DRY RUN (default). Nothing will be deleted. Pass --confirm to delete."
fi
echo "Cutover date: $CUTOVER_DATE (${ELAPSED_DAYS} days ago; retention ${RETENTION_DAYS} days satisfied)"
echo "Resources to delete:"
if [ "$INCLUDE_USER_POOL" -eq 1 ]; then
  echo "  - Cognito user pool: $LEGACY_USER_POOL_ID"
fi
for b in ${BUCKETS[@]+"${BUCKETS[@]}"}; do
  echo "  - S3 bucket (emptied, then removed): s3://$b"
done
if [ "$INCLUDE_USER_POOL" -eq 0 ]; then
  echo "  (Legacy user pool not included: pass --include-user-pool to delete it.)"
fi

run() {
  if [ "$CONFIRM" -eq 1 ]; then
    echo "+ $*"
    "$@"
  else
    echo "[dry-run] $*"
  fi
}

# --- Execution -------------------------------------------------------------

for b in ${BUCKETS[@]+"${BUCKETS[@]}"}; do
  run aws s3 rb "s3://$b" --force ${REGION_ARGS[@]+"${REGION_ARGS[@]}"}
done

if [ "$INCLUDE_USER_POOL" -eq 1 ]; then
  # If deletion protection is ACTIVE on the pool, this fails; disable it
  # deliberately in the console or CLI first. The script does not do it.
  run aws cognito-idp delete-user-pool --user-pool-id "$LEGACY_USER_POOL_ID" \
    ${REGION_ARGS[@]+"${REGION_ARGS[@]}"}
fi

if [ "$CONFIRM" -eq 1 ]; then
  echo "Deletion finished."
else
  echo "Dry run finished. Re-run with --confirm to delete."
fi
