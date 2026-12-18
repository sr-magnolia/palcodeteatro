/**
 * /api/companies/[id]/members (admin only)
 *   POST   { user_id } -> adds the user to the company (idempotent)
 *   DELETE { user_id } -> removes the user from the company (idempotent)
 * Members with the verified producer role can update the company (PUT /api/companies/[id]).
 */
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, int, parseId, readJsonObject } from "@/lib/api";
import { prisma } from "@/lib/prisma";

type Ctx = { params: Promise<{ id: string }> };

async function resolve(request: Request, ctx: Ctx) {
  await requireRole(request, "admin");
  const companyId = parseId((await ctx.params).id, "company id");
  const body = await readJsonObject(request);
  const userId = int(body, "user_id", { min: 1, max: 2_147_483_647, required: true }) as number;
  if (!(await prisma.company.findUnique({ where: { id: companyId }, select: { id: true } }))) {
    throw new HttpError(404, "Company not found.");
  }
  if (!(await prisma.user.findUnique({ where: { id: userId }, select: { id: true } }))) {
    throw new HttpError(404, "User not found.");
  }
  return { key: { user_id: userId, company_id: companyId } };
}

function fail(err: unknown) {
  if (err instanceof HttpError) return errorResponse(err);
  return authErrorResponse(err);
}

export async function POST(request: Request, ctx: Ctx) {
  try {
    const { key } = await resolve(request, ctx);
    await prisma.companyMember.upsert({
      where: { user_id_company_id: key },
      create: key,
      update: {},
    });
    return Response.json({ member: true });
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    const { key } = await resolve(request, ctx);
    await prisma.companyMember.deleteMany({ where: key });
    return Response.json({ member: false });
  } catch (err) {
    return fail(err);
  }
}
