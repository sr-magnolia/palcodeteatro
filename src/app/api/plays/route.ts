/**
 * GET  /api/plays   Public catalog of plays with optional filters.
 * POST /api/plays   Create a play (admin only).
 *
 * GET query params (all optional):
 *   q (title search, es/en), genre, country (production country), city, company (id or name),
 *   language (production language), minRating (0.5-5), page, pageSize (max 50).
 * Only approved productions are considered for the production filters.
 */

import type { NextRequest } from "next/server";
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { FILTER_COUNTRIES, filterCountryOf } from "@/lib/catalog";
import { validatePlay } from "@/lib/catalog-validation";
import { prisma } from "@/lib/prisma";
import { getPlayIdsWithMinRating, getPlayRatings } from "@/lib/ratings";
import { playPhotoUrl } from "@/lib/play-photo";
import type { Prisma } from "../../../../generated/prisma/client";

function param(sp: URLSearchParams, key: string, max = 120): string | undefined {
  const v = sp.get(key)?.trim();
  if (!v) return undefined;
  if (v.length > max) throw new HttpError(400, `"${key}" is too long.`);
  return v;
}

function intParam(sp: URLSearchParams, key: string, def: number, min: number, max: number) {
  const raw = sp.get(key);
  if (raw === null) return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `"${key}" must be an integer between ${min} and ${max}.`);
  }
  return n;
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;
    const q = param(sp, "q");
    const genre = param(sp, "genre");
    const country = param(sp, "country");
    const city = param(sp, "city");
    const company = param(sp, "company");
    const language = param(sp, "language", 10);
    const page = intParam(sp, "page", 1, 1, 100000);
    const pageSize = intParam(sp, "pageSize", 20, 1, 50);

    let minRating: number | undefined;
    const minRaw = sp.get("minRating");
    if (minRaw !== null) {
      minRating = Number(minRaw);
      if (!Number.isFinite(minRating) || minRating < 0.5 || minRating > 5) {
        throw new HttpError(400, `"minRating" must be a number between 0.5 and 5.`);
      }
    }

    const productionWhere: Prisma.ProductionWhereInput = { approval_status: "approved" };
    if (country) {
      // Supported countries (mx | us | uk) match every stored spelling ("mexico" = "México").
      const key = filterCountryOf(country);
      productionWhere.country = key
        ? { in: [...FILTER_COUNTRIES[key]], mode: "insensitive" }
        : { equals: country, mode: "insensitive" };
    }
    if (city) productionWhere.city = { equals: city, mode: "insensitive" };
    if (language) productionWhere.language = { equals: language, mode: "insensitive" };
    if (company) {
      productionWhere.companies = {
        some: {
          company: /^\d{1,9}$/.test(company)
            ? { id: Number(company) }
            : { name: { contains: company, mode: "insensitive" } },
        },
      };
    }

    const where: Prisma.PlayWhereInput = {};
    if (q) {
      where.OR = [
        { title_es: { contains: q, mode: "insensitive" } },
        { title_en: { contains: q, mode: "insensitive" } },
      ];
    }
    if (genre) where.genre = { equals: genre, mode: "insensitive" };
    if (country || city || company || language) {
      where.productions = { some: productionWhere };
    }
    if (minRating !== undefined) {
      where.id = { in: await getPlayIdsWithMinRating(minRating) };
    }

    const [total, plays] = await Promise.all([
      prisma.play.count({ where }),
      prisma.play.findMany({
        where,
        orderBy: [{ created_at: "desc" }, { id: "desc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          _count: { select: { productions: { where: { approval_status: "approved" } } } },
        },
      }),
    ]);

    const ratings = await getPlayRatings(plays.map((p) => p.id));
    const data = await Promise.all(
      plays.map(async ({ _count, photo_key, ...play }) => ({
        ...play,
        photo_url: await playPhotoUrl(photo_key),
        production_count: _count.productions,
        rating: ratings.get(play.id) ?? { average: null, count: 0 },
      })),
    );

    return Response.json({ data, page, pageSize, total });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireRole(request, "admin");
    const data = validatePlay(await readJsonObject(request), false);
    const play = await prisma.play.create({
      data: data as Prisma.PlayCreateInput,
    });
    return Response.json(play, { status: 201 });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
