/**
 * Pure rules for "Elimina una, salva tres" (Requirement 7.4): each round offers
 * 4 productions; the player eliminates exactly 1 and saves the other 3.
 */

export const KILL_SPARE_ROUND_SIZE = 4;
export const KILL_SPARE_SPARE_COUNT = KILL_SPARE_ROUND_SIZE - 1;

/** Picks `count` distinct random items (partial Fisher-Yates). Does not mutate `items`. */
export function pickRandom<T>(items: readonly T[], count: number, random: () => number = Math.random): T[] {
  const pool = [...items];
  const n = Math.min(count, pool.length);
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(random() * (pool.length - i));
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  return pool.slice(0, n);
}

export type VoteCheck =
  | { ok: true; votes: { production_id: number; vote: "kill" | "spare" }[] }
  | { ok: false; error: string };

/**
 * Checks that a ballot has exactly 1 kill and 3 spare votes, with no repeats,
 * and that together they cover exactly the productions of the round.
 */
export function checkBallot(roundProductionIds: readonly number[], kill: unknown, spare: unknown): VoteCheck {
  const isId = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v);
  if (!isId(kill)) return { ok: false, error: `"kill" must be a production id.` };
  if (!Array.isArray(spare) || spare.length !== KILL_SPARE_SPARE_COUNT || !spare.every(isId)) {
    return { ok: false, error: `"spare" must be an array of exactly ${KILL_SPARE_SPARE_COUNT} production ids.` };
  }
  const all = [kill, ...(spare as number[])];
  if (new Set(all).size !== all.length) {
    return { ok: false, error: "Each production can only receive one vote." };
  }
  const allowed = new Set(roundProductionIds);
  if (all.length !== allowed.size || !all.every((id) => allowed.has(id))) {
    return { ok: false, error: "Votes must cover exactly the productions of the round." };
  }
  return {
    ok: true,
    votes: [
      { production_id: kill, vote: "kill" },
      ...(spare as number[]).map((id) => ({ production_id: id, vote: "spare" as const })),
    ],
  };
}
