/**
 * GET /api/productions/[id]/performances
 *   The individual shows (funciones) of a production, earliest first, with the theater's
 *   IANA `timezone` so clients can show local times. `starts_at` is an absolute UTC instant.
 *   Query params (optional): from = ISO date; only performances at or after it.
 *   Unapproved productions are only visible to admins and to the producer who submitted them.
 *
 * POST /api/productions/[id]/performances
 *   Admin, or a verified producer tied to the production: adds a performance.
 *   Body: { starts_at, hall?, status? }. A `starts_at` without a UTC offset
 *   ("2026-03-14T20:00") is read in the theater's time zone.
 *   409 if the production already has a performance at that instant.
 */
import type { NextRequest } from "next/server";
import { authErrorResponse, getCurrentUser } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { requireProductionEditor } from "@/lib/production-access";
import { validatePerformance } from "@/lib/schedule-validation";
import { prisma } from "@/lib/prisma";

function isUniqueViolation(err: unknown) {
  return typeof err === "object" && err !== null && (err as { code?: string }).code === "P2002";
}

export async function GET(request: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    const fromRaw = request.nextUrl.searchParams.get("from");
    let from: Date | undefined;
    if (fromRaw !== null) {
      from = new Date(fromRaw);
      if (!/^\d{4}-\d{2}-\d{2}/.test(fromRaw) || Number.isNaN(from.getTime())) {
        throw new HttpError(400, `"from" must be an ISO 8601 date.`);
      }
    }
    const production = await prisma.production.findUnique({
      where: { id },
      select: {
        approval_status: true,
        created_by_sub: true,
        theater: { select: { timezone: true } },
        performances: {
          where: from ? { starts_at: { gte: from } } : {},
          orderBy: { starts_at: "asc" },
          select: { id: true, starts_at: true, hall: true, status: true },
        },
      },
    });
    if (!production) throw new HttpError(404, "Production not found.");
    if (production.approval_status !== "approved") {
      const user = await getCurrentUser(request);
      const canSee =
        user && (user.groups.includes("admin") || user.sub === production.created_by_sub);
      if (!canSee) throw new HttpError(404, "Production not found.");
    }
    return Response.json({
      timezone: production.theater?.timezone ?? null,
      data: production.performances,
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    const { production } = await requireProductionEditor(request, id);
    const data = validatePerformance(
      await readJsonObject(request),
      false,
      production.theater?.timezone ?? null,
    );
    const performance = await prisma.performance.create({
      data: {
        production_id: id,
        starts_at: data.starts_at!,
        hall: data.hall,
        status: data.status,
      },
    });
    return Response.json(performance, { status: 201 });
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
