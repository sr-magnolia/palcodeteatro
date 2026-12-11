/**
 * GET /api/admin/moderate?status=open|resolved
 *   Admin only. Reviews with reports (open = at least one unresolved report),
 *   most reported first. Includes hidden reviews. Response: { data: ReportedReviewDto[] }.
 *
 * POST /api/admin/moderate  { review_id, action }
 *   Admin only. action: hide | unhide | spoiler | delete | dismiss.
 *   hide only sets `is_hidden` (the row is kept); delete removes it for good.
 *   Every action except unhide marks the review's open reports as resolved.
 */
import type { NextRequest } from "next/server";
import { authErrorResponse, requireRole } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject, rejectUnknownKeys } from "@/lib/api";
import { prisma } from "@/lib/prisma";
import {
  MODERATION_ACTIONS,
  isModerationAction,
  reviewPatchFor,
  type ReportedReviewDto,
} from "@/lib/moderation";

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, "admin");
    const status = request.nextUrl.searchParams.get("status") ?? "open";
    if (status !== "open" && status !== "resolved") {
      throw new HttpError(400, `"status" must be one of: open, resolved.`);
    }
    const rows = await prisma.review.findMany({
      where:
        status === "open"
          ? { reports: { some: { resolved_at: null } } }
          : { reports: { some: {}, none: { resolved_at: null } } },
      orderBy: [{ created_at: "desc" }, { id: "desc" }],
      take: 200,
      select: {
        id: true,
        production_id: true,
        overall_score: true,
        review_text: true,
        review_language: true,
        has_spoiler: true,
        is_hidden: true,
        created_at: true,
        production: { select: { play: { select: { title_es: true, title_en: true } } } },
        reports: {
          where: status === "open" ? { resolved_at: null } : {},
          select: { reason: true },
        },
      },
    });
    const data: ReportedReviewDto[] = rows
      .map((r) => ({
        id: r.id,
        production_id: r.production_id,
        production_title: r.production.play.title_es,
        overall_score: r.overall_score == null ? null : Number(r.overall_score),
        review_text: r.review_text,
        review_language: r.review_language,
        has_spoiler: r.has_spoiler,
        is_hidden: r.is_hidden,
        created_at: r.created_at.toISOString(),
        report_count: r.reports.length,
        reasons: r.reports.map((x) => x.reason).filter((x): x is string => !!x),
      }))
      .sort((a, b) => b.report_count - a.report_count);
    return Response.json({ data });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    await requireRole(request, "admin");
    const body = await readJsonObject(request);
    rejectUnknownKeys(body, ["review_id", "action"]);
    if (typeof body.review_id !== "number" || !Number.isInteger(body.review_id)) {
      throw new HttpError(400, `"review_id" must be an integer.`);
    }
    const reviewId = parseId(String(body.review_id), "review_id");
    if (!isModerationAction(body.action)) {
      throw new HttpError(400, `"action" must be one of: ${MODERATION_ACTIONS.join(", ")}.`);
    }
    const action = body.action;

    const exists = await prisma.review.findUnique({ where: { id: reviewId }, select: { id: true } });
    if (!exists) throw new HttpError(404, "Review not found.");

    if (action === "delete") {
      // Reports and likes cascade.
      await prisma.review.delete({ where: { id: reviewId } });
      return Response.json({ review_id: reviewId, action, deleted: true });
    }

    const patch = reviewPatchFor(action);
    await prisma.$transaction(async (tx) => {
      if (patch) await tx.review.update({ where: { id: reviewId }, data: patch });
      if (action !== "unhide") {
        await tx.reviewReport.updateMany({
          where: { review_id: reviewId, resolved_at: null },
          data: { resolved_at: new Date() },
        });
      }
    });
    return Response.json({ review_id: reviewId, action, deleted: false });
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
