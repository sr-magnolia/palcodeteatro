/**
 * PUT /api/performances/[id]
 *   Partial update of a performance: starts_at, hall, status (available | sold_out | cancelled).
 *   Admin, or a verified producer tied to the performance's production.
 *   A `starts_at` without a UTC offset is read in the theater's time zone.
 *
 * DELETE /api/performances/[id]
 *   Removes the performance. To keep it visible as called off, set status "cancelled" instead.
 */
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { requireProductionEditor, requireProductionWriter } from "@/lib/production-access";
import { validatePerformance } from "@/lib/schedule-validation";
import { prisma } from "@/lib/prisma";

function isUniqueViolation(err: unknown) {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

async function loadOwned(request: Request, rawId: string) {
  await requireProductionWriter(request);
  const id = parseId(rawId);
  const performance = await prisma.performance.findUnique({
    where: { id },
    select: { id: true, production_id: true },
  });
  if (!performance) throw new HttpError(404, "Performance not found.");
  const { production } = await requireProductionEditor(request, performance.production_id);
  return { id, production };
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id, production } = await loadOwned(request, (await ctx.params).id);
    const data = validatePerformance(
      await readJsonObject(request),
      true,
      production.theater?.timezone ?? null,
    );
    return Response.json(await prisma.performance.update({ where: { id }, data }));
  } catch (err) {
    if (isUniqueViolation(err)) {
      return Response.json(
        { error: "This production already has a performance at that date and time." },
        { status: 409 },
      );
    }
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await loadOwned(request, (await ctx.params).id);
    await prisma.performance.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
