/**
 * POST /api/onboarding/history
 *
 * Onboarding history import (Requirement 2.3 / 10.3): registers several past
 * performances for the authenticated user in simplified mode, where theater
 * and seat section are optional.
 *
 * Body: { entries: [{ production_id, seen_at (YYYY-MM-DD), theater_id?, seat_section?,
 *                     seen_country?, seen_city? }] }  (1-50 entries)
 * A performance already in the diary for the same production and date is skipped.
 * Response 201: { created: number, skipped: number }
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, readJsonObject, rejectUnknownKeys } from "@/lib/api";
import { assertDiaryReferencesExist, validateDiaryEntry } from "@/lib/diary-validation";
import { HISTORY_MAX_ENTRIES } from "@/lib/onboarding-constants";
import { prisma } from "@/lib/prisma";
import { recordActivity } from "@/lib/streak";

const ENTRY_FIELDS = [
  "production_id",
  "seen_at",
  "theater_id",
  "seat_section",
  "seen_country",
  "seen_city",
] as const;

export async function POST(request: Request) {
  try {
    const user = await requireAuth(request);
    const body = await readJsonObject(request);
    rejectUnknownKeys(body, ["entries"]);

    const raw = body.entries;
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > HISTORY_MAX_ENTRIES) {
      throw new HttpError(400, `"entries" must be an array of 1-${HISTORY_MAX_ENTRIES} items.`);
    }

    const entries = raw.map((e) => {
      if (typeof e !== "object" || e === null || Array.isArray(e)) {
        throw new HttpError(400, `Each entry must be a JSON object.`);
      }
      const obj = e as Record<string, unknown>;
      rejectUnknownKeys(obj, ENTRY_FIELDS);
      return validateDiaryEntry(obj, false, { simplified: true });
    });
    for (const data of entries) await assertDiaryReferencesExist(data);

    const existing = await prisma.diaryEntry.findMany({
      where: { user_sub: user.sub, production_id: { in: entries.map((d) => d.production_id!) } },
      select: { production_id: true, seen_at: true },
    });
    const key = (productionId: number, d: Date) => `${productionId}:${d.toISOString().slice(0, 10)}`;
    const taken = new Set(existing.map((x) => key(x.production_id, x.seen_at)));

    const fresh = entries.filter((d) => {
      const k = key(d.production_id!, d.seen_at!);
      if (taken.has(k)) return false;
      taken.add(k);
      return true;
    });

    if (fresh.length > 0) {
      await prisma.diaryEntry.createMany({
        data: fresh.map((d) => ({
          user_sub: user.sub,
          production_id: d.production_id!,
          seen_at: d.seen_at!,
          seen_country: d.seen_country,
          seen_city: d.seen_city,
          theater_id: d.theater_id,
          seat_section: d.seat_section,
        })),
      });
    }
    if (fresh.length > 0) await recordActivity(user);
    return Response.json(
      { created: fresh.length, skipped: entries.length - fresh.length },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
