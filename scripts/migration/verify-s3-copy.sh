#!/usr/bin/env bash
# Verify that the object count and total size per prefix (productions/, cards/)
# match between the Legacy_Buckets and the new bucket.
#
# Read-only: only `aws s3 ls` (ListObjectsV2) is issued. Nothing is written or
# deleted in either bucket. Exits 0 when every prefix matches, 1 on any
# mismatch, 2 on usage or AWS errors.
#
# Usage:
#   scripts/migration/verify-s3-copy.sh \
#     --source-media-bucket <legacy-media> \
#     --source-cards-bucket <legacy-cards> \
#     --dest-bucket <new-bucket> \
#     [--dest-cards-bucket <new-cards-bucket>] \
#     [--region <region>] [--dry-run]
#
# Environment fallbacks: SOURCE_MEDIA_BUCKET, SOURCE_CARDS_BUCKET, DEST_BUCKET,
# DEST_CARDS_BUCKET, AWS_REGION.
#
# --dry-run prints the listing commands that would run and exits 0 without
# calling AWS.

set -euo pipefail

SOURCE_MEDIA_BUCKET="${SOURCE_MEDIA_BUCKET:-}"
SOURCE_CARDS_BUCKET="${SOURCE_CARDS_BUCKET:-}"
DEST_BUCKET="${DEST_BUCKET:-}"
DEST_CARDS_BUCKET="${DEST_CARDS_BUCKET:-}"
REGION="${AWS_REGION:-}"
DRY_RUN=0

usage() {
  sed -n '2,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'
}

die() {
  echo "Error: $*" >&2
  exit 2
}

while [ $# -gt 0 ]; do
  case "$1" in
    --source-media-bucket) SOURCE_MEDIA_BUCKET="${2:-}"; shift 2 ;;
    --source-cards-bucket) SOURCE_CARDS_BUCKET="${2:-}"; shift 2 ;;
    --dest-bucket) DEST_BUCKET="${2:-}"; shift 2 ;;
    --dest-cards-bucket) DEST_CARDS_BUCKET="${2:-}"; shift 2 ;;
    --region) REGION="${2:-}"; shift 2 ;;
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

# Prints "<count> <bytes>" for s3://bucket/prefix/.
summarize() {
  local bucket="$1" prefix="$2"
  local out count size
  out="$(aws s3 ls "s3://${bucket}/${prefix}/" --recursive --summarize \
    ${REGION_ARGS[@]+"${REGION_ARGS[@]}"})" || die "Could not list s3://${bucket}/${prefix}/"
  count="$(printf '%s\n' "$out" | awk -F: '/Total Objects:/ {gsub(/[ \r]/, "", $2); print $2}')"
  size="$(printf '%s\n' "$out" | awk -F: '/Total Size:/ {gsub(/[ \r]/, "", $2); print $2}')"
  [ -n "$count" ] && [ -n "$size" ] || die "Unexpected listing output for s3://${bucket}/${prefix}/"
  echo "$count $size"
}

FAILED=0

compare_prefix() {
  local src_bucket="$1" dst_bucket="$2" prefix="$3"
  if [ "$DRY_RUN" -eq 1 ]; then
    echo "[dry-run] aws s3 ls s3://${src_bucket}/${prefix}/ --recursive --summarize"
    echo "[dry-run] aws s3 ls s3://${dst_bucket}/${prefix}/ --recursive --summarize"
    return 0
  fi
  local src dst src_count src_size dst_count dst_size
  src="$(summarize "$src_bucket" "$prefix")"
  dst="$(summarize "$dst_bucket" "$prefix")"
  src_count="${src% *}"; src_size="${src#* }"
  dst_count="${dst% *}"; dst_size="${dst#* }"
  if [ "$src_count" = "$dst_count" ] && [ "$src_size" = "$dst_size" ]; then
    echo "OK       ${prefix}/: ${src_count} objects, ${src_size} bytes"
  else
    echo "MISMATCH ${prefix}/: source ${src_count} objects / ${src_size} bytes, destination ${dst_count} objects / ${dst_size} bytes" >&2
    FAILED=1
  fi
}

compare_prefix "$SOURCE_MEDIA_BUCKET" "$DEST_BUCKET" "productions"
compare_prefix "$SOURCE_CARDS_BUCKET" "$DEST_CARDS_BUCKET" "cards"

if [ "$FAILED" -ne 0 ]; then
  echo "Verification failed. Re-run scripts/migration/copy-s3-objects.sh and verify again." >&2
  exit 1
fi

if [ "$DRY_RUN" -eq 1 ]; then
  echo "Dry run finished. No AWS calls were made."
else
  echo "Verification passed."
fi
