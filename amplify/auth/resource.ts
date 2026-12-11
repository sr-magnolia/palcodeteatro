import { defineAuth } from '@aws-amplify/backend';
import { postConfirmation } from './post-confirmation/resource';

/**
 * New Cognito user pool and identity pool created by Amplify. Email/password
 * only: no Hosted UI, OAuth or social providers. The profile attributes match
 * what the sign-up form sends (src/lib/user-profile-logic.ts).
 */
export const auth = defineAuth({
  loginWith: { email: true },
  userAttributes: {
    givenName: { required: false, mutable: true },
    familyName: { required: false, mutable: true },
    preferredUsername: { required: false, mutable: true },
  },
  groups: ['spectator', 'actor', 'producer', 'admin'],
  triggers: { postConfirmation },
  access: (allow) => [allow.resource(postConfirmation).to(['addUserToGroup'])],
});
