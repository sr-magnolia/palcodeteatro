/**
 * POST /api/lists/[id]/items
 *   Owner only. Adds { production_id } to the list (idempotent).
 *   201 when added, 200 when it was already in the list.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, int, parseId, readJsonObject, rejectUnknownKeys } from "@/lib/api";
import { findList, itemSelect, toListProduction } from "@/lib/lists";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await ensureUser(await requireAuth(request));
    const id = parseId((await ctx.params).id);
    const body = await readJsonObject(request);
    rejectUnknownKeys(body, ["production_id"]);
    const productionId = int(body, "production_id", {
      required: true,
      min: 1,
      max: 2147483647,
    }) as number;

    await findList(id, user.id);
    const production = await prisma.production.findUnique({
      where: { id: productionId },
      select: { id: true },
    });
    if (!production) {
      throw new HttpError(400, `"production_id" does not reference an existing production.`);
    }

    const key = { list_id: id, production_id: productionId };
    const existing = await prisma.listItem.findUnique({
      where: { list_id_production_id: key },
      select: itemSelect,
    });
    if (existing) return Response.json(toListProduction(existing));

    const item = await prisma.listItem.upsert({
      where: { list_id_production_id: key },
      create: key,
      update: {},
      select: itemSelect,
    });
    return Response.json(toListProduction(item), { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
