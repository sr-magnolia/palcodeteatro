/**
 * Custom lists and wishlist (Requirement 4): validation, ownership checks and
 * serialisation shared by the /api/lists routes.
 *
 * The wishlist is a regular `lists` row with `is_wishlist = true` (one per
 * user, created lazily). `region_filter` stores the region the list is
 * organised by; it filters the items shown but never restricts what can be
 * added.
 */

import { HttpError, definedOnly, rejectUnknownKeys, str } from "@/lib/api";
import { regionOf, type Region } from "@/lib/catalog";
import { prisma } from "@/lib/prisma";

export const LIST_NAME_MAX = 100;
export const WISHLIST_DEFAULT_NAME = "Wishlist";

const REGION_VALUES: readonly string[] = ["mx", "us", "intl"];

export type ListProduction = {
  id: number;
  play_id: number;
  title_es: string;
  title_en: string;
  city: string;
  country: string;
  region: Region;
  added_at: string;
};

export type ListSummary = {
  id: number;
  name: string;
  region_filter: Region | null;
  is_wishlist: boolean;
  item_count: number;
  created_at: string;
};

export type ListDetail = Omit<ListSummary, "item_count"> & {
  is_owner: boolean;
  owner: { username: string | null; display_name: string };
  /** Items matching `region_filter` (all items when it is null). */
  items: ListProduction[];
  item_count: number;
};

function parseRegion(body: Record<string, unknown>): Region | null | undefined {
  const v = body.region_filter;
  if (v === undefined) return undefined;
  if (v === null) return null;
  if (typeof v !== "string" || !REGION_VALUES.includes(v)) {
    throw new HttpError(400, `"region_filter" must be one of: mx, us, intl, or null.`);
  }
  return v as Region;
}

/** Validates a create/update payload. `is_wishlist` is only accepted on create. */
export function validateList(body: Record<string, unknown>, mode: "create" | "update") {
  const create = mode === "create";
  rejectUnknownKeys(body, create ? ["name", "region_filter", "is_wishlist"] : ["name", "region_filter"]);

  const isWishlist = body.is_wishlist;
  if (isWishlist !== undefined && typeof isWishlist !== "boolean") {
    throw new HttpError(400, `"is_wishlist" must be a boolean.`);
  }
  const wishlist = isWishlist === true;

  const name = str(body, "name", { required: create && !wishlist, max: LIST_NAME_MAX });
  return definedOnly({
    name: name ?? (create && wishlist ? WISHLIST_DEFAULT_NAME : undefined),
    region_filter: parseRegion(body),
    is_wishlist: create ? wishlist : undefined,
  });
}

const productionSelect = {
  id: true,
  play_id: true,
  city: true,
  country: true,
  play: { select: { title_es: true, title_en: true } },
} as const;

export const itemSelect = {
  added_at: true,
  production: { select: productionSelect },
} as const;

type ItemRow = {
  added_at: Date;
  production: {
    id: number;
    play_id: number;
    city: string;
    country: string;
    play: { title_es: string; title_en: string };
  };
};

export function toListProduction(row: ItemRow): ListProduction {
  const p = row.production;
  return {
    id: p.id,
    play_id: p.play_id,
    title_es: p.play.title_es,
    title_en: p.play.title_en,
    city: p.city,
    country: p.country,
    region: regionOf(p.country),
    added_at: row.added_at.toISOString(),
  };
}

export function toListSummary(l: {
  id: number;
  name: string;
  region_filter: Region | null;
  is_wishlist: boolean;
  created_at: Date;
  _count: { items: number };
}): ListSummary {
  return {
    id: l.id,
    name: l.name,
    region_filter: l.region_filter,
    is_wishlist: l.is_wishlist,
    item_count: l._count.items,
    created_at: l.created_at.toISOString(),
  };
}

/** Loads a list or throws 404. Pass `ownerId` to require ownership (404 otherwise). */
export async function findList(id: number, ownerId?: number) {
  const list = await prisma.list.findUnique({ where: { id } });
  if (!list || (ownerId !== undefined && list.user_id !== ownerId)) {
    throw new HttpError(404, "List not found.");
  }
  return list;
}

/** Returns the user's wishlist, creating it if it does not exist yet. */
export async function ensureWishlist(userId: number) {
  const existing = await prisma.list.findFirst({
    where: { user_id: userId, is_wishlist: true },
    orderBy: { id: "asc" },
  });
  if (existing) return existing;
  return prisma.list.create({
    data: { user_id: userId, name: WISHLIST_DEFAULT_NAME, is_wishlist: true },
  });
}
