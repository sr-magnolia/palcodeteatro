/**
 * Server-side data helpers for "Elimina una, salva tres" (Requirement 7.4).
 * Types mirror the JSON returned by /api/games/kill-spare.
 */

import { HttpError } from "@/lib/api";
import { KILL_SPARE_ROUND_SIZE, pickRandom } from "@/lib/kill-spare-logic";
import { prisma } from "@/lib/prisma";
import type { ProductionRef } from "@/lib/identity";

export type KillSpareRound = { id: number; productions: ProductionRef[] };

export type KillSpareRow = { production: ProductionRef; count: number };

export type KillSpareTables = { most_killed: KillSpareRow[]; most_spared: KillSpareRow[] };

export type KillSparePayload = {
  tables: KillSpareTables;
  /** Distinct approved productions the caller has seen; null when anonymous. */
  seen_count: number | null;
  min_seen: number;
};

const TABLE_SIZE = 10;

const productionRefSelect = {
  id: true,
  city: true,
  country: true,
  play: { select: { id: true, title_es: true, title_en: true } },
} as const;

/** Ids of approved productions the user has logged in their diary. */
export async function seenProductionIds(userSub: string): Promise<number[]> {
  const rows = await prisma.diaryEntry.findMany({
    where: { user_sub: userSub, production: { approval_status: "approved" } },
    distinct: ["production_id"],
    select: { production_id: true },
  });
  return rows.map((r) => r.production_id);
}

export async function productionRefs(ids: readonly number[]): Promise<ProductionRef[]> {
  const rows = await prisma.production.findMany({
    where: { id: { in: [...ids] } },
    select: productionRefSelect,
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter((p): p is ProductionRef => !!p);
}

/** Creates a round with 4 random productions the user has already seen. */
export async function createRound(userId: number, userSub: string): Promise<KillSpareRound> {
  const seen = await seenProductionIds(userSub);
  if (seen.length < KILL_SPARE_ROUND_SIZE) {
    throw new HttpError(
      422,
      `You need at least ${KILL_SPARE_ROUND_SIZE} seen productions in your diary to play.`,
    );
  }
  const chosen = pickRandom(seen, KILL_SPARE_ROUND_SIZE);
  const round = await prisma.killSpareRound.create({
    data: { user_id: userId, production_ids: chosen },
    select: { id: true },
  });
  return { id: round.id, productions: await productionRefs(chosen) };
}

/** Public tables: productions most eliminated and most saved across all rounds. */
export async function buildTables(): Promise<KillSpareTables> {
  const top = async (vote: "kill" | "spare"): Promise<KillSpareRow[]> => {
    const groups = await prisma.killSpareVote.groupBy({
      by: ["production_id"],
      where: { vote },
      _count: { _all: true },
      orderBy: [{ _count: { production_id: "desc" } }, { production_id: "asc" }],
      take: TABLE_SIZE,
    });
    const refs = await productionRefs(groups.map((g) => g.production_id));
    const byId = new Map(refs.map((p) => [p.id, p]));
    return groups.flatMap((g) => {
      const production = byId.get(g.production_id);
      return production ? [{ production, count: g._count._all }] : [];
    });
  };
  const [most_killed, most_spared] = await Promise.all([top("kill"), top("spare")]);
  return { most_killed, most_spared };
}
