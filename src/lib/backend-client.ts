/**
 * Browser client for the Amplify Gen 3 backend (sign-in and session).
 *
 * The URL and publishable key are inlined at build time (next.config.ts `env`)
 * from the AMPLIFY_BACKEND_URL / AMPLIFY_BACKEND_PUBLISHABLE_KEY variables each
 * deployment carries, or that `aws amplifygen3 local run` sets for `next dev`.
 * Both are safe to ship to the browser. Call `backend()` from browser code only
 * (effects and event handlers), never while a page renders on the server.
 */
import { createClient } from "@aws-amplifygen3/backend-client-js";

type BackendClient = ReturnType<typeof createClient>;

let client: BackendClient | null = null;

export function backend(): BackendClient {
  if (typeof window === "undefined") {
    throw new Error("backend() is browser-only; server code verifies the Bearer JWT (src/lib/auth.ts).");
  }
  return (client ??= createClient(
    process.env.AMPLIFY_BACKEND_URL!,
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!,
  ));
}
