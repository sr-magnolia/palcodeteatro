/**
 * GET  /api/companies?q=&pageSize=   Search companies by name (admin or verified producer).
 *   Response: { data: Company[], total }. pageSize defaults to 10 (max 50).
 * POST /api/companies                Creates a company (201). Admin or verified producer.
 *   Body: { name, country, focus?, base_city?, verified? }. Only admins may set "verified".
 *   A producer who creates a company becomes a member of it, so they can edit it later.
 *   409 if a company with the same name and country already exists.
 */
import { AuthError, authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { listEntity } from "@/lib/admin-catalog";
import { validateCompany } from "@/lib/catalog-validation";
import { requireProductionWriter } from "@/lib/production-access";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";
import type { Prisma } from "../../../../generated/prisma/client";

export async function GET(request: Request) {
  try {
    await requireProductionWriter(request);
    const sp = new URL(request.url).searchParams;
    const pageSize = Number(sp.get("pageSize") ?? 10);
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 50) {
      throw new HttpError(400, `"pageSize" must be an integer between 1 and 50.`);
    }
    const q = sp.get("q")?.trim().slice(0, 120) || undefined;
    const { data, total } = await listEntity("companies", { q, page: 1, pageSize });
    return Response.json({ data, total });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user, isAdmin } = await requireProductionWriter(request);
    const body = await readJsonObject(request);
    if (!isAdmin && "verified" in body) {
      throw new AuthError(403, `Only admins can change "verified".`);
    }
    const data = validateCompany(body, false);
    const duplicate = await prisma.company.findFirst({
      where: {
        name: { equals: data.name as string, mode: "insensitive" },
        country: { equals: data.country as string, mode: "insensitive" },
      },
      select: { id: true },
    });
    if (duplicate) throw new HttpError(409, "A company with that name and country already exists.");
    const creator = isAdmin ? null : await ensureUser(user);
    const company = await prisma.company.create({
      data: {
        ...(data as Prisma.CompanyCreateInput),
        ...(creator ? { members: { create: { user_id: creator.id } } } : {}),
      },
    });
    return Response.json(company, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}