/**
 * Access control and reference checks for production write endpoints.
 */

import { AuthError, requireAuth, type CognitoUser } from "@/lib/auth";
import { HttpError } from "@/lib/api";
import { prisma } from "@/lib/prisma";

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
