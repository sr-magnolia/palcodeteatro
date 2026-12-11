/**
 * POST /api/admin/verify-role
 *   Admin only. Body: { request_id, decision: "approve" | "reject" }.
 *
 *   approve: adds the requester to the Cognito group of the role, then (in one
 *            transaction) upserts `user_roles` (verified_at / verified_by) and marks
 *            the request approved. The Cognito call goes first: if it fails the
 *            request stays pending (502) and the approval can be retried.
 *   reject:  marks the request rejected.
 *
 *   409 if the request was already resolved. The user's new group appears in
 *   their JWT after the next token refresh (the client forces one).
 */

import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { addUserToGroup } from "@/lib/cognito-admin";
import { prisma } from "@/lib/prisma";
import { toRoleRequestDto, validateDecision } from "@/lib/role-requests";
import { ensureUser } from "@/lib/users";

export async function POST(request: Request) {
  try {
    const admin = await ensureUser(await requireRole(request, "admin"));
    const { request_id, decision } = validateDecision(await readJsonObject(request));

    const req = await prisma.roleRequest.findUnique({
      where: { id: request_id },
      include: { user: { select: { id: true, cognito_sub: true } } },
    });
    if (!req) throw new HttpError(404, "Role request not found.");
    if (req.status !== "pending") throw new HttpError(409, "This request was already resolved.");

    const now = new Date();

    if (decision === "approve") {
      try {
        await addUserToGroup(req.user.cognito_sub, req.role);
      } catch (err) {
        console.error("Cognito AdminAddUserToGroup failed", err);
        throw new HttpError(502, "Could not assign the Cognito group. Try again.");
      }
      const [updated] = await prisma.$transaction([
        prisma.roleRequest.update({
          where: { id: req.id },
          data: { status: "approved", reviewed_at: now, reviewed_by: admin.id },
        }),
        prisma.userRole.upsert({
          where: { user_id_role: { user_id: req.user.id, role: req.role } },
          create: { user_id: req.user.id, role: req.role, verified_at: now, verified_by: admin.id },
          update: { verified_at: now, verified_by: admin.id },
        }),
      ]);
      return Response.json(toRoleRequestDto(updated));
    }

    const updated = await prisma.roleRequest.update({
      where: { id: req.id },
      data: { status: "rejected", reviewed_at: now, reviewed_by: admin.id },
    });
    return Response.json(toRoleRequestDto(updated));
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
