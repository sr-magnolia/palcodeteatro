/**
 * /api/companies/[id]/follow (all methods require auth)
 *   GET    -> { following }
 *   POST   -> follow the company (idempotent) -> { following: true }
 *   DELETE -> unfollow the company (idempotent) -> { following: false }
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

type Ctx = { params: Promise<{ id: string }> };

async function resolve(request: Request, ctx: Ctx) {
  const caller = await ensureUser(await requireAuth(request));
  const companyId = parseId((await ctx.params).id, "company id");
  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company) throw new HttpError(404, "Company not found.");
  return { caller, company };
}

function fail(err: unknown) {
  if (err instanceof HttpError) return errorResponse(err);
  return authErrorResponse(err);
}

export async function GET(request: Request, ctx: Ctx) {
  try {
    const { caller, company } = await resolve(request, ctx);
    const row = await prisma.companyFollow.findUnique({
      where: { user_id_company_id: { user_id: caller.id, company_id: company.id } },
    });
    return Response.json({ following: row !== null });
  } catch (err) {
    return fail(err);
  }
}

export async function POST(request: Request, ctx: Ctx) {
  try {
    const { caller, company } = await resolve(request, ctx);
    const key = { user_id: caller.id, company_id: company.id };
    await prisma.companyFollow.upsert({
      where: { user_id_company_id: key },
      create: key,
      update: {},
    });
    return Response.json({ following: true });
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    const { caller, company } = await resolve(request, ctx);
    await prisma.companyFollow.deleteMany({
      where: { user_id: caller.id, company_id: company.id },
    });
    return Response.json({ following: false });
  } catch (err) {
    return fail(err);
  }
}
