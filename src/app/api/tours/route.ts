/**
 * GET /api/tours
 *
 * Public list of tours (giras). Query params (all optional):
 *   play_id   only the tours of one play
 *
 * POST /api/tours
 *
 * Admin, or a verified producer tied to the play: creates a tour. Add its stops by
 * setting `tour_id` (and `tour_order`) on the productions of that play.
 * Body: { play_id, name, start_date?, end_date?, status? }
 */
import type { NextRequest } from "next/server";
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { requirePlayEditor, requireProductionWriter } from "@/lib/production-access";
import { validateTour } from "@/lib/schedule-validation";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const playIdRaw = request.nextUrl.searchParams.get("play_id");
    const playId = playIdRaw === null ? null : parseId(playIdRaw, "play_id");
    const tours = await prisma.tour.findMany({
      where: playId === null ? {} : { play_id: playId },
      orderBy: [{ start_date: "asc" }, { id: "asc" }],
      take: 100,
      select: {
        id: true,
        play_id: true,
        name: true,
        start_date: true,
        end_date: true,
        status: true,
        _count: { select: { productions: { where: { approval_status: "approved" } } } },
      },
    });
    return Response.json({
      data: tours.map(({ _count, ...tour }) => ({ ...tour, stop_count: _count.productions })),
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireProductionWriter(request);
    const data = validateTour(await readJsonObject(request), false);
    const { user } = await requirePlayEditor(request, data.play_id!);
    const tour = await prisma.tour.create({
      data: {
        play_id: data.play_id!,
        name: data.name!,
        start_date: data.start_date,
        end_date: data.end_date,
        status: data.status,
        created_by_sub: user.sub,
      },
    });
    return Response.json(tour, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
