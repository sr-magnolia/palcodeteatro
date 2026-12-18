/**
 * GET /api/plays/[id]   Play detail with its approved productions (public).
 * PUT /api/plays/[id]   Update a play (admin only, partial update).
 */

import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { validatePlay } from "@/lib/catalog-validation";
import { companiesInclude, flattenCompanies } from "@/lib/production-companies";
import { prisma } from "@/lib/prisma";
import { getPlayRatings, getProductionRating } from "@/lib/ratings";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    const play = await prisma.play.findUnique({
      where: { id },
      include: {
        productions: {
          where: { approval_status: "approved" },
          orderBy: [{ start_date: "desc" }, { id: "desc" }],
          include: { ...companiesInclude, theater: true },
        },
      },
    });
    if (!play) throw new HttpError(404, "Play not found.");

    const [rating, productionRatings] = await Promise.all([
      getPlayRatings([id]).then((m) => m.get(id) ?? { average: null, count: 0 }),
      Promise.all(play.productions.map((p) => getProductionRating(p.id))),
    ]);

    return Response.json({
      ...play,
      rating,
      productions: play.productions.map(({ created_by_sub: _owner, ...p }, i) => ({
        ...flattenCompanies(p),
        rating: productionRatings[i],
      })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireRole(request, "admin");
    const id = parseId((await ctx.params).id);
    const data = validatePlay(await readJsonObject(request), true);

    const existing = await prisma.play.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new HttpError(404, "Play not found.");

    const play = await prisma.play.update({ where: { id }, data });
    return Response.json(play);
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
