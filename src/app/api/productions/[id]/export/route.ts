/**
 * GET /api/productions/[id]/export
 *   CSV of aggregated engagement data. Verified producer who owns the production,
 *   or admin (403 otherwise). Contains no emails, names or other personal data.
 */
import { authErrorResponse } from "@/lib/auth";
import { HttpError, errorResponse, parseId } from "@/lib/api";
import { getExportData, requireProductionOwner } from "@/lib/producer-dashboard";
import { buildExportCsv } from "@/lib/producer-dashboard-logic";

export async function GET(request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const id = parseId((await ctx.params).id);
    await requireProductionOwner(request, id);
    const csv = buildExportCsv(await getExportData(id));
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="production-${id}-engagement.csv"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
