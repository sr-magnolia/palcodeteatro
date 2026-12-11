/**
 * GET /api/admin/metrics
 *   Admin only. Global metrics computed with aggregate queries:
 *   signups per week (last 12), logged functions per region (mx/us/intl) and
 *   the most active productions. Response: MetricsDto.
 */
import type { NextRequest } from "next/server";
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse } from "@/lib/api";
import { getGlobalMetrics } from "@/lib/metrics";

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, "admin");
    return Response.json(await getGlobalMetrics());
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
