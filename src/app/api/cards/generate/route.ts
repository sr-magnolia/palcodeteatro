/**
 * POST /api/cards/generate (requires auth)
 *
 * Body: { card_type: "wrapped"|"playbill"|"game_result"|"badge",
 *         metadata: { ... }, format?: "story"|"feed"|"both" }
 * Renders the card(s) as PNG with Satori, uploads them to S3 and returns
 * { url, urls: { story?: string, feed?: string } } (`url` is the first generated one).
 * story = 1080x1920 (9:16), feed = 1080x1080 (1:1).
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { cardKey, renderCardPng, uploadCard } from "@/lib/cards";
import { parseCardRequest, type CardFormat } from "@/lib/cards-logic";
import { ensureUser } from "@/lib/users";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let cognitoUser;
  try {
    cognitoUser = await requireAuth(request);
  } catch (err) {
    return authErrorResponse(err);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON body." }, { status: 400 });
  }
  const parsed = parseCardRequest(body);
  if (!parsed.ok) return Response.json({ error: parsed.error }, { status: 400 });
  const { card_type, metadata, formats } = parsed.value;

  try {
    const user = await ensureUser(cognitoUser);
    const username = user.username ?? String(user.id);
    const origin = new URL(request.url).origin;
    const profileUrl = `${origin}/perfil/${username}`;

    const urls: Partial<Record<CardFormat, string>> = {};
    for (const format of formats) {
      const png = await renderCardPng({
        type: card_type,
        metadata,
        format,
        handle: `@${username}`,
        profileUrl,
      });
      urls[format] = await uploadCard(png, cardKey(user.id, card_type, format));
    }
    return Response.json({ url: urls[formats[0]], urls });
  } catch (err) {
    console.error("cards/generate failed", err);
    return Response.json({ error: "Could not generate the card." }, { status: 500 });
  }
}
