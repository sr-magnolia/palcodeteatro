/**
 * Server-side Cognito admin operations (group assignment).
 *
 * Uses the default AWS credential chain (Lambda execution role in Amplify, or
 * local AWS credentials in dev). The role needs `cognito-idp:AdminAddUserToGroup`
 * on the user pool (see docs/cognito-setup.md).
 */

import {
  AdminAddUserToGroupCommand,
  CognitoIdentityProviderClient,
} from "@aws-sdk/client-cognito-identity-provider";

let _client: CognitoIdentityProviderClient | null = null;

function getClient(): CognitoIdentityProviderClient {
  if (!_client) {
    _client = new CognitoIdentityProviderClient({
      region: process.env.COGNITO_REGION ?? process.env.NEXT_PUBLIC_COGNITO_REGION ?? "us-east-1",
    });
  }
  return _client;
}

/**
 * Adds a user to a Cognito group. Idempotent: Cognito does not fail when the
 * user already belongs to the group. `username` is the Cognito username, which
 * for email-based pools equals the `sub` stored in `users.cognito_sub`.
 */
export async function addUserToGroup(username: string, group: string): Promise<void> {
  const userPoolId = process.env.COGNITO_USER_POOL_ID ?? process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID;
  if (!userPoolId) throw new Error("Missing COGNITO_USER_POOL_ID.");
  await getClient().send(
    new AdminAddUserToGroupCommand({ UserPoolId: userPoolId, Username: username, GroupName: group }),
  );
}
