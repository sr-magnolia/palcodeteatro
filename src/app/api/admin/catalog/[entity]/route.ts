/**
 * Admin catalog collection endpoint. Admin only (401 / 403 otherwise).
 *
 * GET  /api/admin/catalog/[entity]?q=&status=&country=&city=&page=&pageSize=
 *   entity: plays | productions | theaters | companies | persons
 *   `status` (pending|approved|rejected) only applies to productions, so the
 *   admin can review producer submissions and edits. `country` (mx | us | uk, matches every spelling) and `city`
 *   (city: partial, case-insensitive) only apply to theaters and companies
 *   (for companies, `city` matches `base_city`).
 *   Response: { data, page, pageSize, total }
 * POST /api/admin/catalog/[entity]   Creates a record (201).
 */
import type { NextRequest } from "next/server";
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { createEntity, listEntity, parseEntity } from "@/lib/admin-catalog";

type Ctx = { params: Promise<{ entity: string }> };

export async function GET(request: NextRequest, ctx: Ctx) {
  try {
    await requireRole(request, "admin");
    const entity = parseEntity((await ctx.params).entity);
    const sp = request.nextUrl.searchParams;
    const page = Number(sp.get("page") ?? 1);
    const pageSize = Number(sp.get("pageSize") ?? 20);
    if (!Number.isInteger(page) || page < 1 || page > 100000) {
      throw new HttpError(400, `"page" must be a positive integer.`);
    }
    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
      throw new HttpError(400, `"pageSize" must be an integer between 1 and 100.`);
    }
    const q = sp.get("q")?.trim().slice(0, 120) || undefined;
    const status = sp.get("status") || undefined;
    const country = sp.get("country")?.trim().toLowerCase().slice(0, 80) || undefined;
    const city = sp.get("city")?.trim().slice(0, 120) || undefined;
    const { data, total } = await listEntity(entity, { q, status, country, city, page, pageSize });
    return Response.json({ data, page, pageSize, total });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request, ctx: Ctx) {
  try {
    const user = await requireRole(request, "admin");
    const entity = parseEntity((await ctx.params).entity);
    const created = await createEntity(entity, await readJsonObject(request), user.sub);
    return Response.json(created, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
