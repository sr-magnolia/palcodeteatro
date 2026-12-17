/**
 * PUT /api/theaters/[id]
 *   Partial update of a theater (name, city, country, is_alternative_venue).
 *   Allowed for admins and verified producers (401 / 403 otherwise).
 */
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { updateEntity } from "@/lib/admin-catalog";
import { requireProductionWriter } from "@/lib/production-access";

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { user } = await requireProductionWriter(request);
    const id = parseId((await ctx.params).id);
    return Response.json(await updateEntity("theaters", id, await readJsonObject(request), user.sub));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
