/**
 * POST /api/onboarding/history
 *
 * Onboarding history import (Requirement 2.3 / 10.3): registers several past
 * performances for the authenticated user in simplified mode, where theater
 * and seat section are optional.
 *
 * Body: { entries: [{ production_id, seen_at (YYYY-MM-DD), theater_id?, seat_section?,
 *                     seen_country?, seen_city? }] }  (1-50 entries)
 * Instead of production_id an entry may send play_id + seen_country (mx | us | uk) +
 * seen_city, for plays without a production in the catalog: the play's production
 * in that city is reused, or created as "pending" (see resolvePlayProduction).
 * A performance already in the diary for the same production and date is skipped.
 * Response 201: { created: number, skipped: number, production_ids: number[] }
 */

import { authErrorResponse, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, int, readJsonObject, rejectUnknownKeys, str } from "@/lib/api";
import {
  assertDiaryReferencesExist,
  resolvePlayProduction,
  supportedCountryName,
  validateDiaryEntry,
} from "@/lib/diary-validation";
import { HISTORY_MAX_ENTRIES } from "@/lib/onboarding-constants";
import { prisma } from "@/lib/prisma";
import { recordActivity } from "@/lib/streak";

const ENTRY_FIELDS = [
  "production_id",
  "play_id",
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

    // Validate every entry before touching the database.
    const parsed = raw.map((e) => {
      if (typeof e !== "object" || e === null || Array.isArray(e)) {
        throw new HttpError(400, `Each entry must be a JSON object.`);
      }
      const obj = e as Record<string, unknown>;
      rejectUnknownKeys(obj, ENTRY_FIELDS);
      if (obj.play_id === undefined) {
        return { data: validateDiaryEntry(obj, false, { simplified: true }), byPlay: null };
      }
      if (obj.production_id !== undefined) {
        throw new HttpError(400, `Send either "production_id" or "play_id", not both.`);
      }
      const playId = int(obj, "play_id", { required: true, min: 1, max: 2147483647 }) as number;
      const country = supportedCountryName(obj.seen_country);
      const city = (str(obj, "seen_city", { required: true, max: 100 }) as string).trim();
      if (!city) throw new HttpError(400, `"seen_city" is required.`);
      const rest = { ...obj };
      delete rest.play_id;
      // production_id is a placeholder here; it is resolved below.
      const data = validateDiaryEntry(
        { ...rest, production_id: 1, seen_country: country, seen_city: city },
        false,
        { simplified: true },
      );
      return { data, byPlay: { playId, country, city } };
    });

    const entries = [];
    for (const { data, byPlay } of parsed) {
      if (byPlay) {
        data.production_id = await resolvePlayProduction(
          user.sub,
          byPlay.playId,
          byPlay.country,
          byPlay.city,
        );
      } else {
        await assertDiaryReferencesExist(data);
      }
      entries.push(data);
    }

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
      {
        created: fresh.length,
        skipped: entries.length - fresh.length,
        // Same order as the request, so play_id entries learn their production.
        production_ids: entries.map((d) => d.production_id!),
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}
