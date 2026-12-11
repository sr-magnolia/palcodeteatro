/**
 * POST /api/wrapped (requires auth)
 *
 * On-demand yearly summary card. Body (all optional): { year?: number, format?: "story"|"feed"|"both" }.
 * `year` defaults to the current year. Stats are computed server-side from the
 * caller's diary and reviews, then rendered with the "wrapped" card.
 * Response: { stats, url, urls }.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { cardKey, renderCardPng, uploadCard } from "@/lib/cards";
import { parseCardRequest, type CardFormat } from "@/lib/cards-logic";
import { ensureUser } from "@/lib/users";
import { getWrapped } from "@/lib/wrapped";
import { wrappedCardMetadata } from "@/lib/wrapped-logic";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let cognitoUser;
  try {
    cognitoUser = await requireAuth(request);
  } catch (err) {
    return authErrorResponse(err);
  }

  let body: Record<string, unknown> = {};
  try {
    const text = await request.text();
    if (text.trim()) {
      const parsedBody: unknown = JSON.parse(text);
      if (typeof parsedBody !== "object" || parsedBody === null || Array.isArray(parsedBody)) {
        return Response.json({ error: "Body must be a JSON object." }, { status: 400 });
      }
      body = parsedBody as Record<string, unknown>;
    }
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const currentYear = new Date().getUTCFullYear();
  const year = body.year === undefined ? currentYear : body.year;
  if (typeof year !== "number" || !Number.isInteger(year) || year < 2000 || year > currentYear) {
    return Response.json({ error: `year must be an integer between 2000 and ${currentYear}.` }, { status: 400 });
  }

  try {
    const user = await ensureUser(cognitoUser);
    const stats = await getWrapped(user.cognito_sub, year);

    const parsed = parseCardRequest({
      card_type: "wrapped",
      metadata: wrappedCardMetadata(stats),
      format: body.format,
    });
    if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
    const { metadata, formats } = parsed.value;

    const username = user.username ?? String(user.id);
    const profileUrl = `${new URL(request.url).origin}/perfil/${username}`;

    const urls: Partial<Record<CardFormat, string>> = {};
    for (const format of formats) {
      const png = await renderCardPng({
        type: "wrapped",
        metadata,
        format,
        handle: `@${username}`,
        profileUrl,
      });
      urls[format] = await uploadCard(png, cardKey(user.id, "wrapped", format));
    }
    return Response.json({ stats, url: urls[formats[0]], urls });
  } catch (err) {
    console.error("wrapped failed", err);
    return Response.json({ error: "Could not generate the Wrapped." }, { status: 500 });
  }
}
