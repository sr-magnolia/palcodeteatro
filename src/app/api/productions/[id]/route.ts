/**
 * GET /api/productions/[id]
 *   Production detail: play, companies, theater, cast/crew, rating and reviews.
 *   Unapproved productions are only visible to admins and to the producer who
 *   submitted them (404 for everyone else).
 *
 * PUT /api/productions/[id]
 *   Admin: partial update, may set approval_status.
 *   Producer: may edit only their own productions; the edit resets the
 *   production to "pending" until an admin approves it.
 */

import { AuthError, authErrorResponse, getCurrentUser } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { validateProduction } from "@/lib/catalog-validation";
import { assertReferencesExist, requireProductionWriter } from "@/lib/production-access";
import { companiesInclude, flattenCompanies, replaceCompanyLinks } from "@/lib/production-companies";
import { prisma } from "@/lib/prisma";
import { presignedMediaUrl } from "@/lib/storage";
import { getProductionRating, getProductionReviews } from "@/lib/ratings";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    const production = await prisma.production.findUnique({
      where: { id },
      include: {
        play: true,
        ...companiesInclude,
        theater: true,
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

    const { persons, ...rest } = flattenCompanies(production);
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

    const { company_ids, ...fields } = data;
    const production = await prisma.production.update({
      where: { id },
      data: {
        ...fields,
        companies: replaceCompanyLinks(company_ids),
        approval_status: isAdmin ? approval_status : "pending",
      },
    });
    return Response.json(production);
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
