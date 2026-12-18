/**
 * A production can be made by several companies (e.g. "Mentiras" by Gou and
 * Late). The link table is `production_companies`; API responses expose a flat
 * `companies` array and writes take `company_ids`.
 */
import type { Prisma } from "../../generated/prisma/client";

/** Prisma `include` fragment that loads a production's companies. */
export const companiesInclude = {
  companies: { include: { company: true }, orderBy: { company: { name: "asc" } } },
} satisfies Prisma.ProductionInclude;

/** Replaces the `companies: [{ company }]` link rows with the plain company list. */
export function flattenCompanies<C, T extends { companies: { company: C }[] }>(
  production: T,
): Omit<T, "companies"> & { companies: C[] } {
  return { ...production, companies: production.companies.map((link) => link.company) };
}

/** Nested write for a new production. */
export function createCompanyLinks(companyIds: number[] | undefined) {
  return companyIds?.length
    ? { create: companyIds.map((company_id) => ({ company_id })) }
    : undefined;
}

/** Nested write for an update: `undefined` leaves the links alone, `[]` removes them all. */
export function replaceCompanyLinks(companyIds: number[] | undefined) {
  return companyIds === undefined
    ? undefined
    : { deleteMany: {}, create: companyIds.map((company_id) => ({ company_id })) };
}