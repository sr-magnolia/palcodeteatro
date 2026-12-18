/**
 * PUT /api/companies/[id]
 *   Partial update of a company (name, country, verified, focus, base_city).
 *   Allowed for admins, and for verified producers who are members of the
 *   company (company_members). Only admins may change "verified".
 *   401 / 403 / 404 otherwise.
 */
import { AuthError, authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { updateEntity } from "@/lib/admin-catalog";
import { requireProductionWriter } from "@/lib/production-access";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

export async function PUT(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { user, isAdmin } = await requireProductionWriter(request);
    const id = parseId((await ctx.params).id, "company id");
    const body = await readJsonObject(request);
    if (!isAdmin) {
      if ("verified" in body) {
        throw new AuthError(403, `Only admins can change "verified".`);
      }
      const caller = await ensureUser(user);
      const membership = await prisma.companyMember.findUnique({
        where: { user_id_company_id: { user_id: caller.id, company_id: id } },
        select: { user_id: true },
      });
      if (!membership) throw new AuthError(403, "You do not belong to this company.");
    }
    return Response.json(await updateEntity("companies", id, body, user.sub));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
