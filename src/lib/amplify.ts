/**
 * Amplify client-side configuration for Amazon Cognito authentication.
 *
 * Call `configureAmplify()` once at the app root (in a Client Component or
 * the browser-only entry point). It is a no-op on the server so it can be
 * imported safely from Server Components — just never called there.
 */

import { Amplify } from "aws-amplify";

export type AmplifyConfig = {
  userPoolId: string;
  userPoolClientId: string;
};

/** Reads Cognito config from env vars and validates them at startup. */
function getConfig(): AmplifyConfig {
  const userPoolId = process.env.NEXT_PUBLIC_COGNITO_USER_POOL_ID;
  const userPoolClientId = process.env.NEXT_PUBLIC_COGNITO_CLIENT_ID;

  if (!userPoolId || !userPoolClientId) {
    // In production this should throw; during development we emit a warning so
    // the app still boots when env vars are not yet set.
    if (process.env.NODE_ENV === "production") {
      throw new Error(
        "Missing required env vars: NEXT_PUBLIC_COGNITO_USER_POOL_ID and/or NEXT_PUBLIC_COGNITO_CLIENT_ID",
      );
    }
    console.warn(
      "[Palco] Cognito env vars not set. Auth will not work. " +
        "Set NEXT_PUBLIC_COGNITO_USER_POOL_ID and NEXT_PUBLIC_COGNITO_CLIENT_ID in .env.local.",
    );
  }

  return {
    userPoolId: userPoolId ?? "",
    userPoolClientId: userPoolClientId ?? "",
  };
}

/**
 * Configures Amplify with the Cognito User Pool credentials.
 * Must be called once, client-side only, before any auth operations.
 * Safe to call multiple times — Amplify handles deduplication internally.
 */
export function configureAmplify(): void {
  if (typeof window === "undefined") return; // SSR guard

  const { userPoolId, userPoolClientId } = getConfig();

  Amplify.configure({
    Auth: {
      Cognito: {
        userPoolId,
        userPoolClientId,
        // No hosted UI — we use our own login/registro pages.
        loginWith: {
          email: true,
        },
      },
    },
  });
}

export const amplifyConfig = getConfig();
