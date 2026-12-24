/**
 * GET /api/productions/[id]
 *   Production detail: play, companies, theater, cast/crew, performances (funciones),
 *   the tour it belongs to with all its stops, rating and reviews.
 *   Unapproved productions are only visible to admins and to the producer who
 *   submitted them (404 for everyone else).
 *
 * PUT /api/productions/[id]
 *   Admin: partial update, may set approval_status.
 *   Producer: may edit only their own productions; the edit resets the
 *   production to "pending" until an admin approves it. Exception: changing only
 *   tour_id, tour_order, status (scheduled | cancelled) or the run dates keeps it approved.
 *
 * DELETE /api/productions/[id]
 *   Admin, or the producer who submitted it. Removes the production with its
 *   performances, cast links and photo. 409 if users' diary entries, reviews or
 *   lists still reference it (cancel the run instead).
 */

import { AuthError, authErrorResponse, getCurrentUser } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { deleteEntity } from "@/lib/admin-catalog";
import { validateProduction } from "@/lib/catalog-validation";
import {
  assertProductionRules,
  assertReferencesExist,
  requireProductionWriter,
} from "@/lib/production-access";
import { companiesInclude, flattenCompanies, replaceCompanyLinks } from "@/lib/production-companies";
import { playPhotoUrl } from "@/lib/play-photo";
import { prisma } from "@/lib/prisma";
import { deleteMediaObject, presignedMediaUrl } from "@/lib/storage";
import { getProductionRating, getProductionReviews } from "@/lib/ratings";

/** Producer edits to only these fields keep the production approved. */
const SCHEDULE_ONLY_FIELDS = ["tour_id", "tour_order", "status", "start_date", "end_date"];

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    const production = await prisma.production.findUnique({
      where: { id },
      include: {
        play: true,
        ...companiesInclude,
        theater: true,
        performances: {
          orderBy: { starts_at: "asc" },
          select: { id: true, starts_at: true, hall: true, status: true },
        },
        tour: {
          select: {
            id: true,
            name: true,
            start_date: true,
            end_date: true,
            status: true,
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
                theater: { select: { id: true, name: true } },
              },
            },
          },
        },
        persons: {
          include: { person: true },
          orderBy: [{ person: { role: "asc" } }, { person_id: "asc" }],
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

    const [rating, reviews] = await Promise.all([
      getProductionRating(id),
      getProductionReviews(id),
    ]);

    const { persons, tour, ...flat } = flattenCompanies(production);
    const { photo_key: playPhotoKey, ...playRest } = flat.play;
    const rest = { ...flat, play: { ...playRest, photo_url: await playPhotoUrl(playPhotoKey) } };
    let photo_url: string | null = null;
    if (production.photo_key) {
      try {
        photo_url = await presignedMediaUrl(production.photo_key);
      } catch (e) {
        console.error("Could not sign production photo URL", e);
      }
    }
    return Response.json({
      ...rest,
      created_by_sub: undefined, // internal; never exposed
      photo_key: undefined, // internal; clients get `photo_url`
      photo_url,
      tour: tour
        ? {
            id: tour.id,
            name: tour.name,
            start_date: tour.start_date,
            end_date: tour.end_date,
            status: tour.status,
            stops: tour.productions,
          }
        : null,
      cast: persons.map((pp) => ({
        person_id: pp.person_id,
        name: pp.person.name,
        role: pp.person.role,
        character_name: pp.character_name,
        role_in_production: pp.role_in_production,
      })),
      rating,
      reviews,
    });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { user, isAdmin } = await requireProductionWriter(request);
    const id = parseId((await ctx.params).id);
    const { data, approval_status } = validateProduction(await readJsonObject(request), true);

    if (!isAdmin && approval_status !== undefined) {
      throw new AuthError(403, `Only an admin can change "approval_status".`);
    }

    const existing = await prisma.production.findUnique({ where: { id } });
    if (!existing) throw new HttpError(404, "Production not found.");
    if (!isAdmin && existing.created_by_sub !== user.sub) {
      throw new AuthError(403, "Producers can only edit their own productions.");
    }

    const start = data.start_date !== undefined ? data.start_date : existing.start_date;
    const end = data.end_date !== undefined ? data.end_date : existing.end_date;
    if (start && end && end < start) {
      throw new HttpError(400, `"end_date" cannot be before "start_date".`);
    }
    await assertReferencesExist(data);
    await assertProductionRules(existing, data, id);
    const { company_ids, ...fields } = data;
    const scheduleOnly = Object.keys(fields).every((k) => SCHEDULE_ONLY_FIELDS.includes(k));
    const production = await prisma.production.update({
      where: { id },
      data: {
        ...fields,
        companies: replaceCompanyLinks(company_ids),
        // Moving a run between tours or cancelling it does not need a new review.
        approval_status: isAdmin ? approval_status : scheduleOnly ? undefined : "pending",
      },
    });
    return Response.json(production);
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { user, isAdmin } = await requireProductionWriter(request);
    const id = parseId((await ctx.params).id);
    const existing = await prisma.production.findUnique({
      where: { id },
      select: { created_by_sub: true, photo_key: true },
    });
    if (!existing) throw new HttpError(404, "Production not found.");
    if (!isAdmin && existing.created_by_sub !== user.sub) {
      throw new AuthError(403, "Producers can only delete their own productions.");
    }
    await deleteEntity("productions", id);
    if (existing.photo_key) {
      // The record is already gone; a storage hiccup must not turn this into an error.
      await deleteMediaObject(existing.photo_key).catch((e) =>
        console.error("Could not delete production photo", e),
      );
    }
    return new Response(null, { status: 204 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
