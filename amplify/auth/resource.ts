import { referenceAuth } from '@aws-amplify/backend';

/**
 * Reads a required environment variable and fails with an error naming it
 * when it is unset or empty. No resource identifiers are hardcoded here.
 */
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

/**
 * References the existing Legacy_User_Pool (no data migration, `sub` values
 * preserved). Email/password only: no Hosted UI, OAuth or social providers.
 * The identity pool and its IAM roles are created beforehand
 * (scripts/migration/bootstrap-identity-pool.sh).
 */
export const auth = referenceAuth({
  userPoolId: requireEnv('LEGACY_USER_POOL_ID'),
  userPoolClientId: requireEnv('LEGACY_USER_POOL_CLIENT_ID'),
  identityPoolId: requireEnv('LEGACY_IDENTITY_POOL_ID'),
  authRoleArn: requireEnv('LEGACY_AUTH_ROLE_ARN'),
  unauthRoleArn: requireEnv('LEGACY_UNAUTH_ROLE_ARN'),
  groups: {
    spectator: requireEnv('LEGACY_SPECTATOR_GROUP_ROLE_ARN'),
    actor: requireEnv('LEGACY_ACTOR_GROUP_ROLE_ARN'),
    producer: requireEnv('LEGACY_PRODUCER_GROUP_ROLE_ARN'),
    admin: requireEnv('LEGACY_ADMIN_GROUP_ROLE_ARN'),
  },
});
