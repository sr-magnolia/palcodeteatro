import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

/**
 * next-intl locale-negotiation proxy.
 *
 * Runs at the network boundary on every non-asset, non-API request.
 * Detects the active locale from (in priority order):
 *   1. The PALCO_LOCALE cookie (set when the user switches language)
 *   2. The Accept-Language request header (unauthenticated users)
 *   3. The defaultLocale ("es")
 *
 * Note: In Next.js 16 this file replaces middleware.ts.
 */
export default createMiddleware(routing);

export const config = {
  // Run on all paths except:
  //   - /api/**         (API Routes)
  //   - /_next/**       (Next.js internals)
  //   - /_vercel/**     (Vercel internals)
  //   - paths with a dot (static files: .ico, .png, .svg, …)
  matcher: "/((?!api|_next|_vercel|.*\\..*).*)",
};
