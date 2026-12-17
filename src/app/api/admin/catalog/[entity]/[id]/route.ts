/**
 * Admin catalog item endpoint. Admin only (401 / 403 otherwise).
 *
 * PUT    /api/admin/catalog/[entity]/[id]   Partial update. For productions it may
 *        set `approval_status` (approve / reject a producer's submission or edit).
 * DELETE /api/admin/catalog/[entity]/[id]   Deletes; 409 if still referenced.
 */
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { deleteEntity, parseEntity, updateEntity } from "@/lib/admin-catalog";

type Ctx = { params: Promise<{ entity: string; id: string }> };

export async function PUT(request: Request, ctx: Ctx) {
  try {
    const user = await requireRole(request, "admin");
    const { entity: rawEntity, id: rawId } = await ctx.params;
    const entity = parseEntity(rawEntity);
    const id = parseId(rawId);
    return Response.json(await updateEntity(entity, id, await readJsonObject(request), user.sub));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    await requireRole(request, "admin");
    const { entity: rawEntity, id: rawId } = await ctx.params;
    await deleteEntity(parseEntity(rawEntity), parseId(rawId));
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
