/**
 * Admin catalog CRUD (plays, productions, theaters, companies, persons).
 * Used by /api/admin/catalog/[entity]. Callers must already have checked the
 * `admin` role.
 */
import { HttpError, definedOnly } from "@/lib/api";
import {
  APPROVAL_STATUSES,
  validateCompany,
  validatePerson,
  validatePlay,
  validateProduction,
  validateTheater,
} from "@/lib/catalog-validation";
import { FILTER_COUNTRIES, FILTER_COUNTRY_KEYS, type FilterCountry } from "@/lib/catalog";
import { assertProductionRules, assertReferencesExist, productionExtras } from "@/lib/production-access";
import { createCompanyLinks, flattenCompanies, replaceCompanyLinks } from "@/lib/production-companies";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "../../generated/prisma/client";

export const CATALOG_ENTITIES = ["plays", "productions", "theaters", "companies", "persons"] as const;
export type CatalogEntity = (typeof CATALOG_ENTITIES)[number];

export function parseEntity(value: string): CatalogEntity {
  if (!(CATALOG_ENTITIES as readonly string[]).includes(value)) {
    throw new HttpError(404, "Unknown catalog entity.");
  }
  return value as CatalogEntity;
}

/** Country filter: matches any known spelling of the chosen country (e.g. "mexico" = "México"). */
function countryWhere(country: string) {
  if (!(FILTER_COUNTRY_KEYS as string[]).includes(country)) {
    throw new HttpError(400, `"country" must be one of: ${FILTER_COUNTRY_KEYS.join(", ")}.`);
  }
  return {
    OR: FILTER_COUNTRIES[country as FilterCountry].map((c) => ({
      country: { equals: c, mode: "insensitive" as const },
    })),
  };
}

export type ListOptions = {
  q?: string;
  status?: string;
  /** Theaters and companies. `country` is one of mx | us | uk; `city` is a case-insensitive "contains" (companies match `base_city`). */
  country?: string;
  city?: string;
  page: number;
  pageSize: number;
};

export async function listEntity(
  entity: CatalogEntity,
  { q, status, country, city, page, pageSize }: ListOptions,
) {
  const skip = (page - 1) * pageSize;
  const take = pageSize;
  const contains = (field: string) => ({ [field]: { contains: q, mode: "insensitive" as const } });
  switch (entity) {
    case "plays": {
      const where: Prisma.PlayWhereInput = q
        ? { OR: [contains("title_es"), contains("title_en")] }
        : {};
      const [total, data] = await Promise.all([
        prisma.play.count({ where }),
        prisma.play.findMany({ where, orderBy: { id: "desc" }, skip, take }),
      ]);
      return { data, total };
    }
    case "productions": {
      if (status !== undefined && !(APPROVAL_STATUSES as readonly string[]).includes(status)) {
        throw new HttpError(400, `"status" must be one of: ${APPROVAL_STATUSES.join(", ")}.`);
      }
      const and: Prisma.ProductionWhereInput[] = [];
      if (status) and.push({ approval_status: status as (typeof APPROVAL_STATUSES)[number] });
      if (q) {
        and.push({
          OR: [
            { play: { title_es: { contains: q, mode: "insensitive" } } },
            { play: { title_en: { contains: q, mode: "insensitive" } } },
            contains("city"),
          ],
        });
      }
      const where: Prisma.ProductionWhereInput = { AND: and };
      const [total, rows] = await Promise.all([
        prisma.production.count({ where }),
        prisma.production.findMany({
          where,
          orderBy: { id: "desc" },
          skip,
          take,
          include: {
            play: { select: { title_es: true, title_en: true } },
            companies: { select: { company: { select: { id: true, name: true } } } },
            theater: { select: { name: true } },
          },
        }),
      ]);
      // created_by_sub is internal; expose only whether a producer submitted it.
      const data = rows.map(({ created_by_sub, ...p }) => ({
        ...flattenCompanies(p),
        submitted_by_producer: created_by_sub !== null,
      }));
      return { data, total };
    }
    case "theaters": {
      const and: Prisma.TheaterWhereInput[] = [];
      if (q) and.push({ OR: [contains("name"), contains("city")] });
      if (country) and.push(countryWhere(country));
      if (city) and.push({ city: { contains: city, mode: "insensitive" } });
      const where: Prisma.TheaterWhereInput = { AND: and };
      const [total, data] = await Promise.all([
        prisma.theater.count({ where }),
        prisma.theater.findMany({
          where,
          orderBy: { id: "desc" },
          skip,
          take,
          omit: { created_by_sub: false, updated_by_sub: false },
        }),
      ]);
      return { data, total };
    }
    case "companies": {
      const and: Prisma.CompanyWhereInput[] = [];
      if (q) and.push(contains("name"));
      if (country) and.push(countryWhere(country));
      if (city) and.push({ base_city: { contains: city, mode: "insensitive" } });
      const where: Prisma.CompanyWhereInput = { AND: and };
      const [total, data] = await Promise.all([
        prisma.company.count({ where }),
        prisma.company.findMany({ where, orderBy: { id: "desc" }, skip, take }),
      ]);
      return { data, total };
    }
    case "persons": {
      const where: Prisma.PersonWhereInput = q ? contains("name") : {};
      const [total, data] = await Promise.all([
        prisma.person.count({ where }),
        prisma.person.findMany({ where, orderBy: { id: "desc" }, skip, take }),
      ]);
      return { data, total };
    }
  }
}

export async function createEntity(
  entity: CatalogEntity,
  body: Record<string, unknown>,
  actorSub: string,
) {
  switch (entity) {
    case "plays":
      return prisma.play.create({ data: validatePlay(body, false) as Prisma.PlayCreateInput });
    case "productions": {
      const { data, approval_status } = validateProduction(body, false);
      await assertReferencesExist(data);
      await assertProductionRules(null, data);
      return prisma.production.create({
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
          approval_status: approval_status ?? "approved",
          created_by_sub: actorSub,
        },
      });
    }
    case "theaters":
      return prisma.theater.create({
        data: { ...(validateTheater(body, false) as Prisma.TheaterCreateInput), created_by_sub: actorSub },
      });
    case "companies":
      return prisma.company.create({ data: validateCompany(body, false) as Prisma.CompanyCreateInput });
    case "persons":
      return prisma.person.create({ data: validatePerson(body, false) as Prisma.PersonCreateInput });
  }
}

function notFound(entity: CatalogEntity): never {
  throw new HttpError(404, `${entity} record not found.`);
}

export async function updateEntity(
  entity: CatalogEntity,
  id: number,
  body: Record<string, unknown>,
  actorSub: string,
) {
  switch (entity) {
    case "plays": {
      const data = validatePlay(body, true);
      if (!(await prisma.play.findUnique({ where: { id }, select: { id: true } }))) notFound(entity);
      return prisma.play.update({ where: { id }, data });
    }
    case "productions": {
      const { data, approval_status } = validateProduction(body, true);
      const existing = await prisma.production.findUnique({ where: { id } });
      if (!existing) notFound(entity);
      const start = data.start_date !== undefined ? data.start_date : existing.start_date;
      const end = data.end_date !== undefined ? data.end_date : existing.end_date;
      if (start && end && end < start) {
        throw new HttpError(400, `"end_date" cannot be before "start_date".`);
      }
      await assertReferencesExist(data);
      await assertProductionRules(existing, data, id);
      const { company_ids, ...fields } = data;
      return prisma.production.update({
        where: { id },
        data: {
          ...definedOnly({ ...fields, approval_status }),
          companies: replaceCompanyLinks(company_ids),
        },
      });
    }
    case "theaters": {
      const data = validateTheater(body, true);
      if (!(await prisma.theater.findUnique({ where: { id }, select: { id: true } }))) notFound(entity);
      return prisma.theater.update({ where: { id }, data: { ...data, updated_by_sub: actorSub } });
    }
    case "companies": {
      const data = validateCompany(body, true);
      if (!(await prisma.company.findUnique({ where: { id }, select: { id: true } }))) notFound(entity);
      return prisma.company.update({ where: { id }, data });
    }
    case "persons": {
      const data = validatePerson(body, true);
      if (!(await prisma.person.findUnique({ where: { id }, select: { id: true } }))) notFound(entity);
      return prisma.person.update({ where: { id }, data });
    }
  }
}

/** Deletes a record; 404 if missing, 409 if other records still reference it. */
export async function deleteEntity(entity: CatalogEntity, id: number) {
  try {
    switch (entity) {
      case "plays":
        return await prisma.play.delete({ where: { id } });
      case "productions":
        return await prisma.$transaction(async (tx) => {
          // Cast links belong to the production; reviews, diary entries and
          // lists still reference it, which makes the delete fail with 409.
          await tx.productionPerson.deleteMany({ where: { production_id: id } });
          return tx.production.delete({ where: { id } });
        });
      case "theaters":
        return await prisma.theater.delete({ where: { id } });
      case "companies":
        return await prisma.company.delete({ where: { id } });
      case "persons":
        return await prisma.person.delete({ where: { id } });
    }
  } catch (err) {
    const code = (err as { code?: string }).code;
    if (code === "P2025") notFound(entity);
    if (code === "P2003") {
      throw new HttpError(409, "Cannot delete: other records still reference this one.");
    }
    throw err;
  }
}
