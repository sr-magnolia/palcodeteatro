/**
 * GET /api/lists/[id]
 *   List with its items. Lists are public (they appear on profiles); the
 *   response flags `is_owner` when the caller (optional token) owns it.
 *   Optional `?region=mx|us|intl|all` overrides the list's `region_filter`.
 *
 * PUT /api/lists/[id]
 *   Owner only. Partial update of { name, region_filter }.
 *
 * DELETE /api/lists/[id]
 *   Owner only (204). The wishlist cannot be deleted (422).
 *
 * Writes on lists owned by someone else return 404 so existence is not leaked.
 */

import type { NextRequest } from "next/server";
import { authErrorResponse, getCurrentUser, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject } from "@/lib/api";
import { regionOf } from "@/lib/catalog";
import {
  findList,
  itemSelect,
  toListProduction,
  toListSummary,
  validateList,
} from "@/lib/lists";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

type Ctx = { params: Promise<{ id: string }> };

function fail(err: unknown) {
  if (err instanceof HttpError) return errorResponse(err);
  return authErrorResponse(err);
}

export async function GET(request: NextRequest, ctx: Ctx) {
  try {
    const id = parseId((await ctx.params).id);
    const regionParam = request.nextUrl.searchParams.get("region");
    if (regionParam !== null && !["mx", "us", "intl", "all"].includes(regionParam)) {
      throw new HttpError(400, `"region" must be one of: mx, us, intl, all.`);
    }

    const list = await prisma.list.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, username: true, display_name: true } },
        items: { orderBy: { added_at: "desc" }, select: itemSelect },
      },
    });
    if (!list) throw new HttpError(404, "List not found.");

    const caller = await getCurrentUser(request);
    const callerRow = caller
      ? await prisma.user.findUnique({ where: { cognito_sub: caller.sub }, select: { id: true } })
      : null;

    const all = list.items.map(toListProduction);
    const region = regionParam === "all" ? null : (regionParam ?? list.region_filter);
    const items = region ? all.filter((i) => regionOf(i.country) === region) : all;

    return Response.json({
      id: list.id,
      name: list.name,
      region_filter: list.region_filter,
      is_wishlist: list.is_wishlist,
      created_at: list.created_at.toISOString(),
      is_owner: callerRow?.id === list.user_id,
      owner: { username: list.user.username, display_name: list.user.display_name },
      items,
      item_count: all.length,
    });
  } catch (err) {
    return fail(err);
  }
}

export async function PUT(request: Request, ctx: Ctx) {
  try {
    const user = await ensureUser(await requireAuth(request));
    const id = parseId((await ctx.params).id);
    const data = validateList(await readJsonObject(request), "update");
    await findList(id, user.id);

    const list = await prisma.list.update({
      where: { id },
      data,
      select: {
        id: true,
        name: true,
        region_filter: true,
        is_wishlist: true,
        created_at: true,
        _count: { select: { items: true } },
      },
    });
    return Response.json(toListSummary(list));
  } catch (err) {
    return fail(err);
  }
}

export async function DELETE(request: Request, ctx: Ctx) {
  try {
    const user = await ensureUser(await requireAuth(request));
    const id = parseId((await ctx.params).id);
    const list = await findList(id, user.id);
    if (list.is_wishlist) throw new HttpError(422, "The wishlist cannot be deleted.");
    await prisma.list.delete({ where: { id } });
    return new Response(null, { status: 204 });
  } catch (err) {
    return fail(err);
  }
}
