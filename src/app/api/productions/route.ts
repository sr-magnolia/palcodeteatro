/**
 * GET /api/productions
 *
 * Public list of approved productions (play, company and theater included).
 * Query params (all optional):
 *   region    mx | us | intl   (intl = every country that is neither mx nor us)
 *   status    active           (run in progress today; dated, not cancelled)
 *   city      exact city name, case-insensitive (where is it playing near me?)
 *   tour_id   only the stops of one tour
 *   page, pageSize (max 50)
 * Ordered by start date, then id.
 *
 * POST /api/productions
 *
 * Admin: creates an approved production.
 * Producer: creates a production in "pending" status; an admin must approve it.
 * Any other caller gets 403 (401 if unauthenticated).
 */

import type { NextRequest } from "next/server";
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import {
  requireProductionWriter,
  assertReferencesExist,
  assertProductionRules,
  productionExtras,
} from "@/lib/production-access";
import { validateProduction } from "@/lib/catalog-validation";
import { REGION_COUNTRIES, REGIONS, type Region } from "@/lib/catalog";
import { companiesInclude, createCompanyLinks, flattenCompanies } from "@/lib/production-companies";
import { playPhotoUrl } from "@/lib/play-photo";
import { prisma } from "@/lib/prisma";
import { getProductionRating } from "@/lib/ratings";
import type { Prisma } from "../../../../generated/prisma/client";

function intParam(sp: URLSearchParams, key: string, def: number, min: number, max: number) {
  const raw = sp.get(key);
  if (raw === null) return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) {
    throw new HttpError(400, `"${key}" must be an integer between ${min} and ${max}.`);
  }
  return n;
}

function countryIs(region: "mx" | "us"): Prisma.ProductionWhereInput[] {
  return REGION_COUNTRIES[region].map((c) => ({ country: { equals: c, mode: "insensitive" } }));
}

function regionWhere(region: Region): Prisma.ProductionWhereInput {
  if (region === "intl") return { NOT: [...countryIs("mx"), ...countryIs("us")] };
  return { OR: countryIs(region) };
}

export async function GET(request: NextRequest) {
  try {
    const sp = request.nextUrl.searchParams;

    const regionRaw = sp.get("region");
    if (regionRaw !== null && !REGIONS.includes(regionRaw as Region)) {
      throw new HttpError(400, `"region" must be one of: ${REGIONS.join(", ")}.`);
    }
    const statusRaw = sp.get("status");
    if (statusRaw !== null && statusRaw !== "active") {
      throw new HttpError(400, `"status" must be "active".`);
    }
    const cityRaw = sp.get("city")?.trim();
    if (cityRaw !== undefined && (cityRaw.length === 0 || cityRaw.length > 120)) {
      throw new HttpError(400, `"city" must be 1 to 120 characters.`);
    }
    const tourId = sp.get("tour_id") !== null ? intParam(sp, "tour_id", 0, 1, 2_147_483_647) : null;
    const page = intParam(sp, "page", 1, 1, 100000);
    const pageSize = intParam(sp, "pageSize", 20, 1, 50);

    const and: Prisma.ProductionWhereInput[] = [{ approval_status: "approved" }];
    if (regionRaw) and.push(regionWhere(regionRaw as Region));
    if (cityRaw) and.push({ city: { equals: cityRaw, mode: "insensitive" } });
    if (tourId !== null) and.push({ tour_id: tourId });
    if (statusRaw === "active") {
      const now = new Date();
      and.push(
        { status: "scheduled" },
        { OR: [{ start_date: { not: null } }, { end_date: { not: null } }] },
        { OR: [{ start_date: null }, { start_date: { lte: now } }] },
        { OR: [{ end_date: null }, { end_date: { gte: now } }] },
      );
    }
    const where: Prisma.ProductionWhereInput = { AND: and };

    const [total, productions] = await Promise.all([
      prisma.production.count({ where }),
      prisma.production.findMany({
        where,
        orderBy: [{ start_date: "asc" }, { id: "asc" }],
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          play: true,
          ...companiesInclude,
          theater: true,
          tour: { select: { id: true, name: true } },
        },
      }),
    ]);

    const data = await Promise.all(
      productions.map(async ({ created_by_sub: _internal, ...production }) => {
        const { photo_key, ...play } = production.play;
        return {
          ...flattenCompanies({ ...production, play }),
          rating: await getProductionRating(production.id),
          play_photo_url: await playPhotoUrl(photo_key),
        };
      }),
    );

    return Response.json({ data, page, pageSize, total });
  } catch (err) {
    return errorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const { user, isAdmin } = await requireProductionWriter(request);
    const { data, approval_status } = validateProduction(await readJsonObject(request), false);

    if (!isAdmin && approval_status !== undefined) {
      throw new HttpError(400, `"approval_status" can only be set by an admin.`);
    }
    await assertReferencesExist(data);
    await assertProductionRules(null, data);
    const production = await prisma.production.create({
      data: {
        ...productionExtras(data),
        play_id: data.play_id!,
        country: data.country!,
        city: data.city!,
        language: data.language!,
        companies: createCompanyLinks(data.company_ids),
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
