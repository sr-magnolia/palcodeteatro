/**
 * DELETE /api/lists/[id]/items/[productionId]
 *   Owner only. Removes the production from the list (204, idempotent).
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import { findList } from "@/lib/lists";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

export async function DELETE(
  request: Request,
  ctx: { params: Promise<{ id: string; productionId: string }> },
) {
  try {
    const user = await ensureUser(await requireAuth(request));
    const params = await ctx.params;
    const id = parseId(params.id);
    const productionId = parseId(params.productionId, "productionId");
    await findList(id, user.id);
    await prisma.listItem.deleteMany({ where: { list_id: id, production_id: productionId } });
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
