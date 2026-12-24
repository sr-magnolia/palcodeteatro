/**
 * Access control and reference checks for production write endpoints.
 */

import { AuthError, requireAuth, type CognitoUser } from "@/lib/auth";
import { HttpError } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";
import { assertTicketing, rangesOverlap } from "@/lib/schedule-logic";
import type { validateProduction } from "@/lib/catalog-validation";
import type { ProductionStatusValue } from "@/lib/schedule-validation";

type ProductionData = ReturnType<typeof validateProduction>["data"];

/** The run fields the schedule rules look at. */
export type ExistingRun = {
  play_id: number;
  theater_id: number | null;
  start_date: Date | null;
  end_date: Date | null;
  status: ProductionStatusValue;
  tour_id: number | null;
  price_min: { toNumber(): number } | null;
  price_max: { toNumber(): number } | null;
  currency: string | null;
};

/** New-column values of a production create (undefined = column default). */
export function productionExtras(data: ProductionData) {
  return {
    tour_id: data.tour_id,
    tour_order: data.tour_order,
    status: data.status,
    ticket_url: data.ticket_url,
    price_min: data.price_min,
    price_max: data.price_max,
    currency: data.currency,
  };
}

/**
 * Cross-field rules for a production create/update. `existing` is null on create.
 *  - a price needs a currency and the range must be ordered (400)
 *  - the tour must belong to the same play (400)
 *  - the same play cannot run twice in one theater on overlapping dates (409)
 */
export async function assertProductionRules(
  existing: ExistingRun | null,
  data: ProductionData,
  excludeId?: number,
) {
  const pick = <K extends keyof ProductionData>(key: K, current: unknown) =>
    (data[key] !== undefined ? data[key] : current) as never;
  const play_id: number = data.play_id ?? existing!.play_id;
  const theater_id: number | null = pick("theater_id", existing?.theater_id ?? null);
  const start_date: Date | null = pick("start_date", existing?.start_date ?? null);
  const end_date: Date | null = pick("end_date", existing?.end_date ?? null);
  const status: ProductionStatusValue = data.status ?? existing?.status ?? "scheduled";
  const tour_id: number | null = pick("tour_id", existing?.tour_id ?? null);

  assertTicketing({
    price_min: pick("price_min", existing?.price_min?.toNumber() ?? null),
    price_max: pick("price_max", existing?.price_max?.toNumber() ?? null),
    currency: pick("currency", existing?.currency ?? null),
  });

  if (tour_id !== null) {
    const tour = await prisma.tour.findUnique({ where: { id: tour_id }, select: { play_id: true } });
    if (!tour) throw new HttpError(400, `"tour_id" does not reference an existing tour.`);
    if (tour.play_id !== play_id) {
      throw new HttpError(400, `"tour_id" belongs to a different play.`);
    }
  }

  if (status === "scheduled" && theater_id !== null && start_date && end_date) {
    const clash = await prisma.production.findFirst({
      where: {
        play_id,
        theater_id,
        status: "scheduled",
        approval_status: { not: "rejected" },
        ...(excludeId !== undefined ? { id: { not: excludeId } } : {}),
        start_date: { lte: end_date },
        end_date: { gte: start_date },
      },
      select: { id: true, start_date: true, end_date: true },
    });
    if (clash && rangesOverlap(start_date, end_date, clash.start_date, clash.end_date)) {
      throw new HttpError(
        409,
        `This play already has a run in this theater on overlapping dates (production ${clash.id}).`,
      );
    }
  }
}

/**
 * Admin, or a verified producer who created the production or belongs to one of
 * its companies. 401/403 otherwise, 404 if the production does not exist.
 */
export async function requireProductionEditor(request: Request, productionId: number) {
  const { user, isAdmin } = await requireProductionWriter(request);
  const production = await prisma.production.findUnique({
    where: { id: productionId },
    select: {
      id: true,
      created_by_sub: true,
      theater: { select: { timezone: true } },
      companies: { select: { company: { select: { members: { select: { user_id: true } } } } } },
    },
  });
  if (!production) throw new HttpError(404, "Production not found.");
  if (!isAdmin) {
    const caller = await ensureUser(user);
    const linked =
      production.created_by_sub === user.sub ||
      production.companies.some((c) => c.company.members.some((m) => m.user_id === caller.id));
    if (!linked) throw new AuthError(403, "You can only edit productions you produce.");
  }
  return { user, isAdmin, production };
}

/**
 * Allows `admin` and `producer` groups. The `producer` role (user_roles) is only
 * granted after an admin verifies the role (task 29), so group membership is
 * the "verified producer" check. Others get 403.
 */
export async function requireProductionWriter(
  request: Request,
): Promise<{ user: CognitoUser; isAdmin: boolean }> {
  const user = await requireAuth(request);
  const isAdmin = user.groups.includes("admin");
  if (!isAdmin && !user.groups.includes("producer")) {
    throw new AuthError(
      403,
      `Access denied. Required role: "admin" or verified "producer". Your roles: ${user.groups.join(", ") || "none"}.`,
    );
  }
  return { user, isAdmin };
}

/** Throws 400 if a referenced play, company or theater does not exist. */
export async function assertReferencesExist(data: {
  play_id?: number;
  company_ids?: number[];
  theater_id?: number | null;
}) {
  const [play, companyCount, theater] = await Promise.all([
    data.play_id !== undefined
      ? prisma.play.findUnique({ where: { id: data.play_id }, select: { id: true } })
      : true,
    data.company_ids?.length
      ? prisma.company.count({ where: { id: { in: data.company_ids } } })
      : 0,
    data.theater_id
      ? prisma.theater.findUnique({ where: { id: data.theater_id }, select: { id: true } })
      : true,
  ]);
  if (!play) throw new HttpError(400, `"play_id" does not reference an existing play.`);
  if (data.company_ids?.length && companyCount !== data.company_ids.length) {
    throw new HttpError(400, `"company_ids" must only reference existing companies.`);
  }
  if (!theater) throw new HttpError(400, `"theater_id" does not reference an existing theater.`);
}

/**
 * Admin, or a verified producer tied to the play: they created one of its
 * productions or belong (company_members) to a company that produces one.
 * 401/403 otherwise, 404 if the play does not exist.
 */
export async function requirePlayEditor(request: Request, playId: number) {
  const { user, isAdmin } = await requireProductionWriter(request);
  const play = await prisma.play.findUnique({
    where: { id: playId },
    select: { id: true, photo_key: true },
  });
  if (!play) throw new HttpError(404, "Play not found.");
  if (!isAdmin) {
    const caller = await ensureUser(user);
    const linked = await prisma.production.findFirst({
      where: {
        play_id: playId,
        OR: [
          { created_by_sub: user.sub },
          { companies: { some: { company: { members: { some: { user_id: caller.id } } } } } },
        ],
      },
      select: { id: true },
    });
    if (!linked) throw new AuthError(403, "You can only edit plays you produce.");
  }
  return { user, isAdmin, play };
}