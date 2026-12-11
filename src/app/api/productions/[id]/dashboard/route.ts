/**
 * GET /api/productions/[id]/dashboard
 *   Verified producer who owns the production, or admin (403 otherwise).
 *   Returns aggregated metrics and the production's dynamics with progress.
 */
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import {
  getDashboardMetrics,
  getProductionDynamics,
  requireProductionOwner,
} from "@/lib/producer-dashboard";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    const { production } = await requireProductionOwner(request, id);
    const [metrics, dynamics] = await Promise.all([
      getDashboardMetrics(id),
      getProductionDynamics(id),
    ]);
    return Response.json({
      production: { id, title_es: production.play.title_es, title_en: production.play.title_en },
      ...metrics,
      dynamics,
    });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
