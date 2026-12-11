/**
 * GET /api/role-requests
 *   The caller's own role requests, newest first. Response: { data: RoleRequestDto[] }.
 *
 * POST /api/role-requests
 *   Asks for the verified Actor or Producer role. Body: { role: "actor" | "producer", message? }.
 *   Returns 201 with the request (status "pending"). 409 if the caller already has the
 *   role or has a pending request for it. An admin approves it via /api/admin/verify-role.
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import { toRoleRequestDto, validateRoleRequest } from "@/lib/role-requests";
import { ensureUser } from "@/lib/users";

function fail(err: unknown) {
  if (err instanceof HttpError) return errorResponse(err);
  return authErrorResponse(err);
}

export async function GET(request: Request) {
  try {
    const user = await ensureUser(await requireAuth(request));
    const rows = await prisma.roleRequest.findMany({
      where: { user_id: user.id },
      orderBy: { created_at: "desc" },
    });
    return Response.json({ data: rows.map(toRoleRequestDto) });
  } catch (err) {
    return fail(err);
  }
}

export async function POST(request: Request) {
  try {
    const auth = await requireAuth(request);
    const { role, message } = validateRoleRequest(await readJsonObject(request));
    const user = await ensureUser(auth);

    if (auth.groups.includes(role)) {
      throw new HttpError(409, `You already have the "${role}" role.`);
    }
    const pending = await prisma.roleRequest.findFirst({
      where: { user_id: user.id, role, status: "pending" },
      select: { id: true },
    });
    if (pending) throw new HttpError(409, `You already have a pending request for "${role}".`);

    const created = await prisma.roleRequest.create({
      data: { user_id: user.id, role, message },
    });
    return Response.json(toRoleRequestDto(created), { status: 201 });
  } catch (err) {
    return fail(err);
  }
}
