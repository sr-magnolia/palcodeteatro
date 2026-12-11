#!/usr/bin/env bash
#
# Bootstrap the Cognito identity pool and IAM roles that `referenceAuth`
# requires (Requirement 2.8). The Legacy_User_Pool has no identity pool today.
#
# Creates, for ONE branch (or developer Sandbox):
#   - an identity pool (unauthenticated identities enabled) bound to the
#     existing user pool and app client
#   - an authenticated role and an unauthenticated role (with trust policies)
#   - one role per Cognito group (spectator, actor, producer, admin)
#   - the role attachment on the identity pool
# Then prints the LEGACY_* values to set in the Amplify console.
#
# The roles carry NO permission policies. Amplify (`defineStorage`) adds the
# S3 statements it needs when the backend deploys. The user pool, its groups
# and its app client are never modified.
#
# Usage:
#   scripts/migration/bootstrap-identity-pool.sh \
#     --branch <name> --user-pool-id <id> --client-id <id> \
#     [--region <aws-region>] [--dry-run]
#
# Options:
#   --branch         Branch (or sandbox) name; used in resource names.
#   --user-pool-id   Legacy_User_Pool ID, e.g. us-east-1_AbCdEfGhI.
#   --client-id      Legacy user pool app client ID.
#   --region         AWS region. Defaults to the region prefix of the pool ID.
#   --dry-run        Print the AWS CLI commands without running any of them.
#                    No AWS call (not even a read) is made in this mode.
#   -h, --help       Show this help.
#
# Run once per Branch_Deployment and once per developer Sandbox.

set -euo pipefail

usage() {
  sed -n '2,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'
}

die() {
  echo "Error: $*" >&2
  exit 1
}

BRANCH=""
USER_POOL_ID=""
CLIENT_ID=""
REGION=""
DRY_RUN=false

while [[ $# -gt 0 ]]; do
  case "$1" in
    --branch)       [[ $# -ge 2 ]] || die "--branch needs a value"; BRANCH="$2"; shift 2 ;;
    --user-pool-id) [[ $# -ge 2 ]] || die "--user-pool-id needs a value"; USER_POOL_ID="$2"; shift 2 ;;
    --client-id)    [[ $# -ge 2 ]] || die "--client-id needs a value"; CLIENT_ID="$2"; shift 2 ;;
    --region)       [[ $# -ge 2 ]] || die "--region needs a value"; REGION="$2"; shift 2 ;;
    --dry-run)      DRY_RUN=true; shift ;;
    -h|--help)      usage; exit 0 ;;
    *)              die "Unknown argument: $1 (use --help)" ;;
  esac
done

[[ -n "$BRANCH" ]]       || die "Missing required argument: --branch"
[[ -n "$USER_POOL_ID" ]] || die "Missing required argument: --user-pool-id"
[[ -n "$CLIENT_ID" ]]    || die "Missing required argument: --client-id"

# Validate shapes so values are safe to interpolate into names and JSON.
[[ "$USER_POOL_ID" =~ ^[a-z]{2}-[a-z]+-[0-9]+_[A-Za-z0-9]+$ ]] \
  || die "--user-pool-id does not look like a user pool ID (expected e.g. us-east-1_AbCdEfGhI)"
[[ "$CLIENT_ID" =~ ^[A-Za-z0-9]+$ ]] \
  || die "--client-id must be alphanumeric"

if [[ -z "$REGION" ]]; then
  REGION="${USER_POOL_ID%%_*}"
fi
[[ "$REGION" =~ ^[a-z]{2}-[a-z]+-[0-9]+$ ]] || die "Invalid region: $REGION"

# Resource-name-safe branch slug (branches like feature/x become feature-x).
SLUG="$(printf '%s' "$BRANCH" | tr -c 'A-Za-z0-9' '-' | sed -E 's/-+/-/g; s/^-//; s/-$//')"
[[ -n "$SLUG" ]] || die "--branch has no usable characters"
SLUG="${SLUG:0:30}"
POOL_NAME="palco_${SLUG//-/_}"

command -v aws >/dev/null 2>&1 || $DRY_RUN || die "aws CLI not found in PATH"

GROUPS_LIST=(spectator actor producer admin)

# Print a command shell-quoted; execute it unless --dry-run.
run() {
  if $DRY_RUN; then
    printf '[dry-run]'
    printf ' %q' "$@"
    printf '\n'
  else
    "$@"
  fi
}

# Trust policy for roles assumed by identities of this identity pool.
# $1 = identity pool ID, $2 = "authenticated" | "unauthenticated"
trust_policy() {
  cat <<EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": { "Federated": "cognito-identity.amazonaws.com" },
      "Action": "sts:AssumeRoleWithWebIdentity",
      "Condition": {
        "StringEquals": { "cognito-identity.amazonaws.com:aud": "$1" },
        "ForAnyValue:StringLike": { "cognito-identity.amazonaws.com:amr": "$2" }
      }
    }
  ]
}
EOF
}

echo "Bootstrap identity pool"
echo "  branch:        $BRANCH"
echo "  user pool:     $USER_POOL_ID"
echo "  app client:    $CLIENT_ID"
echo "  region:        $REGION"
echo "  mode:          $($DRY_RUN && echo 'DRY RUN (no AWS calls)' || echo 'LIVE')"
echo

PROVIDER="cognito-idp.${REGION}.amazonaws.com/${USER_POOL_ID}"

# --- 1. Identity pool --------------------------------------------------------
echo "# 1. Create identity pool"
if $DRY_RUN; then
  run aws cognito-identity create-identity-pool \
    --region "$REGION" \
    --identity-pool-name "$POOL_NAME" \
    --allow-unauthenticated-identities \
    --no-allow-classic-flow \
    --cognito-identity-providers "ProviderName=${PROVIDER},ClientId=${CLIENT_ID},ServerSideTokenCheck=false" \
    --query IdentityPoolId --output text
  IDENTITY_POOL_ID="${REGION}:<identity-pool-uuid>"
else
  existing="$(aws cognito-identity list-identity-pools --region "$REGION" --max-results 60 \
    --query "IdentityPools[?IdentityPoolName=='${POOL_NAME}'].IdentityPoolId" --output text)"
  if [[ -n "$existing" && "$existing" != "None" ]]; then
    die "An identity pool named '$POOL_NAME' already exists ($existing). Refusing to create a duplicate."
  fi
  IDENTITY_POOL_ID="$(aws cognito-identity create-identity-pool \
    --region "$REGION" \
    --identity-pool-name "$POOL_NAME" \
    --allow-unauthenticated-identities \
    --no-allow-classic-flow \
    --cognito-identity-providers "ProviderName=${PROVIDER},ClientId=${CLIENT_ID},ServerSideTokenCheck=false" \
    --query IdentityPoolId --output text)"
  [[ -n "$IDENTITY_POOL_ID" && "$IDENTITY_POOL_ID" != "None" ]] || die "Identity pool creation returned no ID"
fi
echo

# --- 2. IAM roles ------------------------------------------------------------
# Role names must be <= 64 chars: "palco-" + slug (<=30) + "-" + suffix (<=13).
create_role() {
  local suffix="$1" kind="$2" role_name="palco-${SLUG}-$1"
  trust_policy "$IDENTITY_POOL_ID" "$kind" > "$TRUST_FILE"
  echo "# Create role ${role_name}" >&2
  if $DRY_RUN; then
    {
      echo "[dry-run] trust policy for ${role_name}:"
      sed 's/^/[dry-run]   /' "$TRUST_FILE"
    } >&2
    run aws iam create-role \
      --role-name "$role_name" \
      --assume-role-policy-document "file://<trust-policy-for-${role_name}.json>" \
      --description "Palco ${SLUG} identity pool role (${suffix})" \
      --query Role.Arn --output text >&2
    printf 'arn:aws:iam::<account-id>:role/%s\n' "$role_name"
  else
    if aws iam get-role --role-name "$role_name" >/dev/null 2>&1; then
      die "IAM role '$role_name' already exists. Refusing to modify it."
    fi
    aws iam create-role \
      --role-name "$role_name" \
      --assume-role-policy-document "file://${TRUST_FILE}" \
      --description "Palco ${SLUG} identity pool role (${suffix})" \
      --query Role.Arn --output text
  fi
}

TRUST_FILE="$(mktemp)"
trap 'rm -f "$TRUST_FILE"' EXIT

echo "# 2. Create IAM roles"
AUTH_ROLE_ARN="$(create_role auth authenticated)"
UNAUTH_ROLE_ARN="$(create_role unauth unauthenticated)"

declare -A GROUP_ROLE_ARNS
for g in "${GROUPS_LIST[@]}"; do
  GROUP_ROLE_ARNS[$g]="$(create_role "grp-${g}" authenticated)"
done
echo

# --- 3. Attach roles to the identity pool -----------------------------------
echo "# 3. Attach roles to identity pool"
run aws cognito-identity set-identity-pool-roles \
  --region "$REGION" \
  --identity-pool-id "$IDENTITY_POOL_ID" \
  --roles "authenticated=${AUTH_ROLE_ARN},unauthenticated=${UNAUTH_ROLE_ARN}"
echo

# --- 4. Output ---------------------------------------------------------------
echo "================================================================"
echo "Set these in the Amplify console for branch '${BRANCH}'"
echo "(or in your shell / .env.local for a Sandbox):"
echo "================================================================"
cat <<EOF
LEGACY_USER_POOL_ID=${USER_POOL_ID}
LEGACY_USER_POOL_CLIENT_ID=${CLIENT_ID}
LEGACY_IDENTITY_POOL_ID=${IDENTITY_POOL_ID}
LEGACY_AUTH_ROLE_ARN=${AUTH_ROLE_ARN}
LEGACY_UNAUTH_ROLE_ARN=${UNAUTH_ROLE_ARN}
LEGACY_SPECTATOR_GROUP_ROLE_ARN=${GROUP_ROLE_ARNS[spectator]}
LEGACY_ACTOR_GROUP_ROLE_ARN=${GROUP_ROLE_ARNS[actor]}
LEGACY_PRODUCER_GROUP_ROLE_ARN=${GROUP_ROLE_ARNS[producer]}
LEGACY_ADMIN_GROUP_ROLE_ARN=${GROUP_ROLE_ARNS[admin]}
EOF
echo
if $DRY_RUN; then
  echo "Dry run complete. Nothing was created. Values above are placeholders."
else
  echo "Done. Next: set the variables above, then deploy the Amplify backend."
fi
