/**
 * POST /api/productions/[id]/dynamics
 *   Verified producer who owns the production, or admin. Body:
 *   { type, title, description?, conditions: { target, required_visits? }, starts_at, ends_at }.
 *   The dynamic is always created as "pending" until an admin approves it. Returns 201.
 */
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { requireProductionOwner } from "@/lib/producer-dashboard";
import { validateDynamic } from "@/lib/producer-dashboard-logic";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    const { production } = await requireProductionOwner(request, id);
    const input = validateDynamic(await readJsonObject(request));
    const created = await prisma.engagementDynamic.create({
      data: {
        ...input,
        production_id: id,
        company_id: production.companies[0]?.company_id ?? null,
        status: "pending",
      },
    });
    return Response.json(
      {
        id: created.id,
        type: created.type,
        title: created.title,
        status: created.status,
        starts_at: created.starts_at.toISOString(),
        ends_at: created.ends_at.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
