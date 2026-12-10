/**
 * GET /api/users/me/preferences
 *   The caller's language and taste preferences (creates the `users` row on
 *   first use). Response: Preferences + { username }.
 *
 * PUT /api/users/me/preferences
 *   Partial update used by the onboarding wizard. Accepted fields:
 *   ui_language, review_language ("es" | "en"), favorite_genres (string[]),
 *   main_region ("mx" | "us" | "intl" | null), home_city (string | null),
 *   onboarding_completed (true). Choosing a mx/us main region also fills
 *   `origin_country` when it is still empty.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, definedOnly, errorResponse, readJsonObject } from "@/lib/api";
import { originCountryFor, toPreferences, validatePreferences } from "@/lib/onboarding";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

export async function GET(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    return Response.json({ ...toPreferences(user), username: user.username });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function PUT(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    const p = validatePreferences(await readJsonObject(request));

    const derivedCountry = user.origin_country ? undefined : originCountryFor(p.main_region);
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: definedOnly({
        ui_language: p.ui_language,
        review_language: p.review_language,
        favorite_genres: p.favorite_genres,
        main_region: p.main_region,
        home_city: p.home_city,
        origin_country: derivedCountry,
        onboarding_completed_at:
          p.onboarding_completed && !user.onboarding_completed_at ? new Date() : undefined,
      }),
    });
    return Response.json({ ...toPreferences(updated), username: updated.username });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
