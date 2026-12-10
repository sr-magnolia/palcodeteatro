/**
 * GET /api/games/identity
 *   Public weekly rankings (most wanted characters, most chosen plays). When
 *   the caller is authenticated, `me` holds their three choices and the
 *   "mil veces" history; otherwise `me` is null.
 *   Response: IdentityPayload
 *
 * POST /api/games/identity
 *   Saves/updates the caller's choices. Every key is optional; omitted keys
 *   stay unchanged.
 *   {
 *     dream_role?:     { production_id, character } | null   (null clears it)
 *     thousand_times?: { production_id }                      (cannot be cleared)
 *     would_live_in?:  { production_id, protagonist?: boolean | null } | null
 *   }
 *   `character` must be a character of the production's cast.
 *   "mil veces" can be changed once every 30 days: 409 with `locked_until`
 *   otherwise. Choosing the already-selected production is a no-op.
 *   Response 200: IdentityPayload. 400 invalid input, 404 unknown production.
 */

import { authErrorResponse, getCurrentUser, requireAuth } from "@/lib/auth";
import { HttpError, errorResponse, parseId, readJsonObject, rejectUnknownKeys, str } from "@/lib/api";
import { buildMyIdentity, buildRankings, type IdentityPayload } from "@/lib/identity";
import { thousandTimesLockedUntil } from "@/lib/identity-logic";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";
import type { Prisma } from "../../../../../generated/prisma/client";

function asObject(value: unknown, key: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new HttpError(400, `"${key}" must be an object.`);
  }
  return value as Record<string, unknown>;
}

function productionId(obj: Record<string, unknown>, key: string): number {
  const v = obj.production_id;
  if (typeof v !== "number" || !Number.isInteger(v)) {
    throw new HttpError(400, `"${key}.production_id" must be an integer.`);
  }
  return parseId(String(v), `${key}.production_id`);
}

async function assertApprovedProduction(id: number) {
  const production = await prisma.production.findFirst({
    where: { id, approval_status: "approved" },
    select: { id: true },
  });
  if (!production) throw new HttpError(404, `Production ${id} not found.`);
}

export async function GET(request: Request) {
  try {
    const viewer = await getCurrentUser(request);
    const row = viewer
      ? await prisma.user.findUnique({ where: { cognito_sub: viewer.sub }, select: { id: true } })
      : null;
    const [me, rankings] = await Promise.all([
      row ? buildMyIdentity(row.id) : null,
      buildRankings(),
    ]);
    return Response.json({ me, rankings } satisfies IdentityPayload);
  } catch (err) {
    if (err instanceof HttpError) return errorResponse(err);
    return authErrorResponse(err);
  }
}

export async function POST(request: Request) {
  try {
    const caller = await requireAuth(request);
    const body = await readJsonObject(request);
    rejectUnknownKeys(body, ["dream_role", "thousand_times", "would_live_in"]);

    const data: Prisma.IdentityGameUncheckedUpdateInput = {};
    let dreamRole: { id: number; character: string } | null | undefined;
    let thousandTimesId: number | undefined;

    if (body.dream_role !== undefined) {
      if (body.dream_role === null) {
        dreamRole = null;
      } else {
        const obj = asObject(body.dream_role, "dream_role");
        rejectUnknownKeys(obj, ["production_id", "character"]);
        const id = productionId(obj, "dream_role");
        const character = str(obj, "character", { required: true, max: 120 }) as string;
        await assertApprovedProduction(id);
        const cast = await prisma.productionPerson.findFirst({
          where: { production_id: id, character_name: { equals: character, mode: "insensitive" } },
          select: { character_name: true },
        });
        if (!cast?.character_name) {
          throw new HttpError(400, `"dream_role.character" is not a character of this production.`);
        }
        dreamRole = { id, character: cast.character_name };
      }
      data.dream_role_production_id = dreamRole?.id ?? null;
      data.dream_role_character = dreamRole?.character ?? null;
    }

    if (body.thousand_times !== undefined) {
      const obj = asObject(body.thousand_times, "thousand_times");
      rejectUnknownKeys(obj, ["production_id"]);
      thousandTimesId = productionId(obj, "thousand_times");
      await assertApprovedProduction(thousandTimesId);
    }

    if (body.would_live_in !== undefined) {
      if (body.would_live_in === null) {
        data.would_live_in_production_id = null;
        data.would_live_protagonist = null;
      } else {
        const obj = asObject(body.would_live_in, "would_live_in");
        rejectUnknownKeys(obj, ["production_id", "protagonist"]);
        const id = productionId(obj, "would_live_in");
        const protagonist = obj.protagonist;
        if (protagonist !== undefined && protagonist !== null && typeof protagonist !== "boolean") {
          throw new HttpError(400, `"would_live_in.protagonist" must be a boolean or null.`);
        }
        await assertApprovedProduction(id);
        data.would_live_in_production_id = id;
        data.would_live_protagonist = protagonist ?? null;
      }
    }

    const user = await ensureUser(caller);
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      const current = await tx.identityGame.findUnique({ where: { user_id: user.id } });

      if (thousandTimesId !== undefined && thousandTimesId !== current?.thousand_times_production_id) {
        const lockedUntil = thousandTimesLockedUntil(current?.thousand_times_updated_at, now);
        if (current?.thousand_times_production_id && lockedUntil) {
          throw new HttpError(
            409,
            `"thousand_times" can be changed again on ${lockedUntil.toISOString().slice(0, 10)}.`,
          );
        }
        data.thousand_times_production_id = thousandTimesId;
        data.thousand_times_updated_at = now;
        await tx.thousandTimesHistory.create({
          data: { user_id: user.id, production_id: thousandTimesId, chosen_at: now },
        });
      }

      await tx.identityGame.upsert({
        where: { user_id: user.id },
        create: { ...(data as Prisma.IdentityGameUncheckedCreateInput), user_id: user.id },
        update: data,
      });
    });

    const [me, rankings] = await Promise.all([buildMyIdentity(user.id, now), buildRankings(now)]);
    return Response.json({ me, rankings } satisfies IdentityPayload);
  } catch (err) {
    if (err instanceof HttpError) {
      if (err.status === 409) {
        // Expose the unlock date in a machine-readable way for the UI.
        const m = /on (\d{4}-\d{2}-\d{2})\./.exec(err.message);
        return Response.json({ error: err.message, locked_until: m?.[1] ?? null }, { status: 409 });
      }
      return errorResponse(err);
    }
    return authErrorResponse(err);
  }
}
