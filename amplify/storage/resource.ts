import { defineStorage } from '@aws-amplify/backend';

/**
 * Single bucket serving both production media (private) and share cards
 * (public read).
 *
 * - `productions/*`: no access rules. Amplify denies every path by default,
 *   so no guest or authenticated browser access exists. Uploads, deletes and
 *   pre-signed reads go through admin-only API Routes using the Compute_Role.
 * - `cards/*`: guest read only. No guest or authenticated write, list or
 *   delete on any path. Anonymous HTTP GET (`<img src>`) is backed by a
 *   bucket policy override in `amplify/backend.ts`.
 */
export const storage = defineStorage({
  name: 'palco-storage',
  isDefault: true,
  // Keep the bucket and its objects when a branch is deleted (Requirement 11.8).
  keepOnDelete: true,
  access: (allow) => ({
    'productions/*': [],
    'cards/*': [allow.guest.to(['read'])],
  }),
});
