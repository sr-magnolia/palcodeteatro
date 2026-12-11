/**
 * POST /api/actor/recognitions
 *   Verified actors only. Body: { fan_user_id, type: "public_thanks" | "badge" | "dm", message? }.
 *   The fan must be the most frequent opted-in fan (ties allowed) of the actor's
 *   productions; otherwise 409. Returns 201 with the stored recognition.
 */
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { validateRecognition } from "@/lib/actor-panel-logic";
import { getActorProductionIds, getTopFans } from "@/lib/actor-panel";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

export async function POST(request: Request) {
  try {
    const actor = await ensureUser(await requireRole(request, "actor"));
    const input = validateRecognition(await readJsonObject(request));
    const fans = await getTopFans(await getActorProductionIds(actor.id));
    if (!fans.some((f) => f.is_top && f.user_id === input.fan_user_id)) {
      throw new HttpError(409, "Recognition can only be sent to your most frequent fan.");
    }
    const created = await prisma.artistRecognition.create({
      data: { actor_user_id: actor.id, ...input },
    });
    return Response.json({ ...created, sent_at: created.sent_at.toISOString() }, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
