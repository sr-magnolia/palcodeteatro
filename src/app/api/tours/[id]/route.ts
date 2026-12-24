/**
 * GET /api/tours/[id]
 *   Tour with its approved stops (productions), in tour order, each with city and theater.
 *
 * PUT /api/tours/[id]
 *   Partial update of name, dates and status (the play cannot change).
 *   Admin, or a verified producer tied to the tour's play.
 *
 * DELETE /api/tours/[id]
 *   Deletes the tour. Its productions are kept and simply detached from it.
 */
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { requirePlayEditor, requireProductionWriter } from "@/lib/production-access";
import { validateTour } from "@/lib/schedule-validation";
import { prisma } from "@/lib/prisma";

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    const tour = await prisma.tour.findUnique({
      where: { id },
      include: {
        play: { select: { id: true, title_es: true, title_en: true } },
        productions: {
          where: { approval_status: "approved" },
          orderBy: [{ tour_order: "asc" }, { start_date: "asc" }, { id: "asc" }],
          select: {
            id: true,
            city: true,
            country: true,
            start_date: true,
            end_date: true,
            status: true,
            tour_order: true,
            ticket_url: true,
            theater: { select: { id: true, name: true, timezone: true } },
          },
        },
      },
    });
    if (!tour) throw new HttpError(404, "Tour not found.");
    const { productions, ...rest } = tour;
    return Response.json({ ...rest, created_by_sub: undefined, stops: productions });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireProductionWriter(request);
    const id = parseId((await ctx.params).id);
    const existing = await prisma.tour.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Tour not found.");
    await requirePlayEditor(request, existing.play_id);
    const data = validateTour(await readJsonObject(request), true);
    const { play_id, ...fields } = data;
    if (play_id !== undefined && play_id !== existing.play_id) {
      throw new HttpError(400, `A tour cannot be moved to another play.`);
    }
    const start = fields.start_date !== undefined ? fields.start_date : existing.start_date;
    const end = fields.end_date !== undefined ? fields.end_date : existing.end_date;
    if (start && end && end < start) {
      throw new HttpError(400, `"end_date" cannot be before "start_date".`);
    }
    const tour = await prisma.tour.update({ where: { id }, data: fields });
    return Response.json(tour);
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireProductionWriter(request);
    const id = parseId((await ctx.params).id);
    const existing = await prisma.tour.findUnique({ where: { id }, select: { play_id: true } });
    if (!existing) throw new HttpError(404, "Tour not found.");
    await requirePlayEditor(request, existing.play_id);
    await prisma.tour.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
