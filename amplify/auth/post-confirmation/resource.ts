import { defineFunction } from '@aws-amplify/backend';
export const postConfirmation = defineFunction({
  name: 'post-confirmation',
  entry: './handler.ts',
  // Keep the function in the auth stack to avoid a circular dependency.
  resourceGroupName: 'auth',
});
