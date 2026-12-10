/**
 * GET /api/lists
 *   The authenticated user's lists (wishlist first). The wishlist is created
 *   on first access.
 *
 * POST /api/lists
 *   Creates a list: { name, region_filter? }. With `is_wishlist: true` the
 *   name is optional; a user can have only one wishlist (409 otherwise).
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { ensureWishlist, toListSummary, validateList } from "@/lib/lists";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

const summarySelect = {
  id: true,
  name: true,
  region_filter: true,
  is_wishlist: true,
  created_at: true,
  _count: { select: { items: true } },
} as const;

export async function GET(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    await ensureWishlist(user.id);
    const lists = await prisma.list.findMany({
      where: { user_id: user.id },
      orderBy: [{ is_wishlist: "desc" }, { created_at: "desc" }, { id: "desc" }],
      select: summarySelect,
    });
    return Response.json({ data: lists.map(toListSummary) });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    const data = validateList(await readJsonObject(request), "create");

    if (data.is_wishlist) {
      const existing = await prisma.list.findFirst({
        where: { user_id: user.id, is_wishlist: true },
        select: { id: true },
      });
      if (existing) throw new HttpError(409, "The user already has a wishlist.");
    }

    const list = await prisma.list.create({
      data: {
        user_id: user.id,
        name: data.name!,
        region_filter: data.region_filter,
        is_wishlist: data.is_wishlist,
      },
      select: summarySelect,
    });
    return Response.json(toListSummary(list), { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
