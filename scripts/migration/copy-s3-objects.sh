#!/usr/bin/env bash
# Copy objects from the Legacy_Buckets to the Amplify-managed bucket.
#
# - Keys are preserved (productions/* and cards/*), so productions.photo_key
#   values in Postgres stay valid.
# - `aws s3 sync` between two S3 locations uses CopyObject, which keeps
#   Content-Type, Cache-Control and the other system metadata of each source
#   object. No metadata is rewritten here.
# - Safe to run repeatedly: sync only copies new or changed objects, so the
#   same command performs the delta sync just before Cutover.
# - Never deletes anything: `--delete` is not used and only read operations
#   are issued against the source buckets.
#
# Usage:
#   scripts/migration/copy-s3-objects.sh \
#     --source-media-bucket <legacy-media> \
#     --source-cards-bucket <legacy-cards> \
#     --dest-bucket <new-bucket> \
#     [--dest-cards-bucket <new-cards-bucket>] \
#     [--region <region>] [--source-cards-region <region>] [--dry-run]
#
# Options may also be provided as environment variables:
#   SOURCE_MEDIA_BUCKET, SOURCE_CARDS_BUCKET, DEST_BUCKET, DEST_CARDS_BUCKET,
#   AWS_REGION, SOURCE_CARDS_REGION
#
# --dest-cards-bucket defaults to --dest-bucket (single-bucket topology).
# If the legacy media and cards buckets are the same bucket, pass the same
# name for both options.
#
# --dry-run passes --dryrun to `aws s3 sync`: it lists what would be copied
# and writes nothing.

set -euo pipefail

SOURCE_MEDIA_BUCKET="${SOURCE_MEDIA_BUCKET:-}"
SOURCE_CARDS_BUCKET="${SOURCE_CARDS_BUCKET:-}"
DEST_BUCKET="${DEST_BUCKET:-}"
DEST_CARDS_BUCKET="${DEST_CARDS_BUCKET:-}"
REGION="${AWS_REGION:-}"
SOURCE_CARDS_REGION="${SOURCE_CARDS_REGION:-}"
DRY_RUN=0

usage() {
  sed -n '2,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'
}

die() {
  echo "Error: $*" >&2
  exit 1
}

while [ $# -gt 0 ]; do
  case "$1" in
    --source-media-bucket) SOURCE_MEDIA_BUCKET="${2:-}"; shift 2 ;;
    --source-cards-bucket) SOURCE_CARDS_BUCKET="${2:-}"; shift 2 ;;
    --dest-bucket) DEST_BUCKET="${2:-}"; shift 2 ;;
    --dest-cards-bucket) DEST_CARDS_BUCKET="${2:-}"; shift 2 ;;
    --region) REGION="${2:-}"; shift 2 ;;
    --source-cards-region) SOURCE_CARDS_REGION="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) die "Unknown argument: $1 (use --help)" ;;
  esac
done

[ -n "$SOURCE_MEDIA_BUCKET" ] || die "--source-media-bucket is required"
[ -n "$SOURCE_CARDS_BUCKET" ] || die "--source-cards-bucket is required"
[ -n "$DEST_BUCKET" ] || die "--dest-bucket is required"
DEST_CARDS_BUCKET="${DEST_CARDS_BUCKET:-$DEST_BUCKET}"

REGION_ARGS=()
if [ -n "$REGION" ]; then
  REGION_ARGS=(--region "$REGION")
fi

SYNC_FLAGS=()
if [ "$DRY_RUN" -eq 1 ]; then
  SYNC_FLAGS+=(--dryrun)
  echo "DRY RUN: no objects will be copied."
fi

sync_prefix() {
  local src_bucket="$1" dst_bucket="$2" prefix="$3"
  local src="s3://${src_bucket}/${prefix}/"
  local dst="s3://${dst_bucket}/${prefix}/"
  echo "==> Syncing ${src} -> ${dst}"
  # No --delete: the destination is never pruned and the source is read-only here.
  aws s3 sync "$src" "$dst" \
    ${REGION_ARGS[@]+"${REGION_ARGS[@]}"} \
    ${SYNC_FLAGS[@]+"${SYNC_FLAGS[@]}"}
}

sync_prefix "$SOURCE_MEDIA_BUCKET" "$DEST_BUCKET" "productions"
sync_prefix "$SOURCE_CARDS_BUCKET" "$DEST_CARDS_BUCKET" "cards"

if [ "$DRY_RUN" -eq 1 ]; then
  echo "Dry run finished. Re-run without --dry-run to copy."
else
  echo "Copy finished. Run scripts/migration/verify-s3-copy.sh to compare counts and sizes."
  echo "Re-run this script before Cutover to pick up objects written since the last run."
fi
