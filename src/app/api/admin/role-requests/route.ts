/**
 * GET /api/admin/role-requests?status=pending|approved|rejected
 *   Admin only. Role requests (default: pending), oldest first so the queue is
 *   processed in order. Response: { data: AdminRoleRequestDto[] }.
 */

import type { NextRequest } from "next/server";
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import {
  REQUEST_STATUSES,
  toRoleRequestDto,
  type AdminRoleRequestDto,
  type RequestStatus,
} from "@/lib/role-requests";

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, "admin");
    const param = request.nextUrl.searchParams.get("status") ?? "pending";
    if (!(REQUEST_STATUSES as readonly string[]).includes(param)) {
      throw new HttpError(400, `"status" must be one of: ${REQUEST_STATUSES.join(", ")}.`);
    }
    const status = param as RequestStatus;

    const rows = await prisma.roleRequest.findMany({
      where: { status },
      orderBy: { created_at: status === "pending" ? "asc" : "desc" },
      take: 200,
      include: { user: { select: { username: true, display_name: true, email: true } } },
    });
    const data: AdminRoleRequestDto[] = rows.map((r) => ({
      ...toRoleRequestDto(r),
      user: r.user,
    }));
    return Response.json({ data });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
