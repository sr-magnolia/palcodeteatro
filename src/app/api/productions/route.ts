/**
 * POST /api/productions
 *
 * Admin: creates an approved production.
 * Producer: creates a production in "pending" status; an admin must approve it.
 * Any other caller gets 403 (401 if unauthenticated).
 */

import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { requireProductionWriter, assertReferencesExist } from "@/lib/production-access";
import { validateProduction } from "@/lib/catalog-validation";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const { user, isAdmin } = await requireProductionWriter(request);
    const { data, approval_status } = validateProduction(await readJsonObject(request), false);

    if (!isAdmin && approval_status !== undefined) {
      throw new HttpError(400, `"approval_status" can only be set by an admin.`);
    }
    await assertReferencesExist(data);

    const production = await prisma.production.create({
      data: {
        play_id: data.play_id!,
        country: data.country!,
        city: data.city!,
        language: data.language!,
        company_id: data.company_id,
        theater_id: data.theater_id,
        start_date: data.start_date,
        end_date: data.end_date,
        approval_status: isAdmin ? (approval_status ?? "approved") : "pending",
        created_by_sub: user.sub,
      },
    });
    return Response.json(production, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
