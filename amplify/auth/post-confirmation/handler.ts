import type { PostConfirmationTriggerHandler } from 'aws-lambda';
import {
  AdminAddUserToGroupCommand,
  CognitoIdentityProviderClient,
} from '@aws-sdk/client-cognito-identity-provider';

const client = new CognitoIdentityProviderClient({});

export const handler: PostConfirmationTriggerHandler = async (event) => {
  if (event.triggerSource === 'PostConfirmation_ConfirmSignUp') {
    try {
      await client.send(
        new AdminAddUserToGroupCommand({
          UserPoolId: event.userPoolId,
          Username: event.userName,
          GroupName: 'spectator',
        }),
      );
    } catch (err) {
      // Never fail the confirmation because group assignment failed.
      console.error('Failed to add user to spectator group', {
        userName: event.userName,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return event;
};
