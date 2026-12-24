/**
 * GET /api/plays/[id]   Play detail with its approved productions (public).
 * PUT /api/plays/[id]   Partial update. Admin, or a verified producer of that play.
 */

import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { validatePlay } from "@/lib/catalog-validation";
import { requirePlayEditor } from "@/lib/production-access";
import { companiesInclude, flattenCompanies } from "@/lib/production-companies";
import { prisma } from "@/lib/prisma";
import { getPlayRatings, getProductionRating } from "@/lib/ratings";
import { playPhotoUrl } from "@/lib/play-photo";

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
      photo_key: undefined, // internal; clients get `photo_url`
      photo_url: await playPhotoUrl(play.photo_key),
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
    const id = parseId((await ctx.params).id);
    await requirePlayEditor(request, id);
    const data = validatePlay(await readJsonObject(request), true);
    const { photo_key, ...play } = await prisma.play.update({ where: { id }, data });
    return Response.json({ ...play, photo_url: await playPhotoUrl(photo_key) });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
