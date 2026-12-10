/**
 * Server-side data helpers for the identity games (Requirement 7.1-7.3).
 * Types mirror the JSON returned by /api/games/identity.
 */

import { prisma } from "@/lib/prisma";
import { thousandTimesLockedUntil, weekWindowStart } from "@/lib/identity-logic";

export type PlayRef = { id: number; title_es: string; title_en: string };

export type ProductionRef = {
  id: number;
  city: string;
  country: string;
  play: PlayRef;
};

export type MyIdentity = {
  dream_role: { production: ProductionRef; character: string } | null;
  thousand_times: { production: ProductionRef; locked_until: string | null } | null;
  would_live_in: { production: ProductionRef; protagonist: boolean | null } | null;
  history: { production: ProductionRef; chosen_at: string }[];
};

export type IdentityRankings = {
  since: string;
  characters: { play: PlayRef; character: string; count: number }[];
  plays: { play: PlayRef; count: number }[];
};

export type IdentityPayload = { me: MyIdentity | null; rankings: IdentityRankings };

const RANKING_SIZE = 10;

const productionRefSelect = {
  id: true,
  city: true,
  country: true,
  play: { select: { id: true, title_es: true, title_en: true } },
} as const;

export async function buildMyIdentity(userId: number, now = new Date()): Promise<MyIdentity> {
  const [game, history] = await Promise.all([
    prisma.identityGame.findUnique({
      where: { user_id: userId },
      include: {
        dream_role: { select: productionRefSelect },
        thousand_times: { select: productionRefSelect },
        would_live_in: { select: productionRefSelect },
      },
    }),
    prisma.thousandTimesHistory.findMany({
      where: { user_id: userId },
      orderBy: [{ chosen_at: "desc" }, { id: "desc" }],
      take: 50,
      include: { production: { select: productionRefSelect } },
    }),
  ]);

  const locked = thousandTimesLockedUntil(game?.thousand_times_updated_at, now);
  return {
    dream_role:
      game?.dream_role && game.dream_role_character
        ? { production: game.dream_role, character: game.dream_role_character }
        : null,
    thousand_times: game?.thousand_times
      ? { production: game.thousand_times, locked_until: locked?.toISOString() ?? null }
      : null,
    would_live_in: game?.would_live_in
      ? { production: game.would_live_in, protagonist: game.would_live_protagonist }
      : null,
    history: history.map((h) => ({
      production: h.production,
      chosen_at: h.chosen_at.toISOString(),
    })),
  };
}

/**
 * Public rankings over choices made in the last 7 days. Different productions
 * of the same play count towards the same play/character.
 */
export async function buildRankings(now = new Date()): Promise<IdentityRankings> {
  const since = weekWindowStart(now);

  const [roleGroups, playGroups] = await Promise.all([
    prisma.identityGame.groupBy({
      by: ["dream_role_production_id", "dream_role_character"],
      where: {
        updated_at: { gte: since },
        dream_role_production_id: { not: null },
        dream_role_character: { not: null },
      },
      _count: { _all: true },
    }),
    prisma.identityGame.groupBy({
      by: ["thousand_times_production_id"],
      where: { thousand_times_updated_at: { gte: since }, thousand_times_production_id: { not: null } },
      _count: { _all: true },
    }),
  ]);

  const productionIds = [
    ...roleGroups.map((g) => g.dream_role_production_id),
    ...playGroups.map((g) => g.thousand_times_production_id),
  ].filter((id): id is number => id !== null);
  const productions = await prisma.production.findMany({
    where: { id: { in: [...new Set(productionIds)] } },
    select: { id: true, play: { select: { id: true, title_es: true, title_en: true } } },
  });
  const playByProduction = new Map(productions.map((p) => [p.id, p.play]));

  const characters = new Map<string, { play: PlayRef; character: string; count: number }>();
  for (const g of roleGroups) {
    const play = playByProduction.get(g.dream_role_production_id ?? -1);
    const character = g.dream_role_character;
    if (!play || !character) continue;
    const key = `${play.id}:${character.toLowerCase()}`;
    const entry = characters.get(key) ?? { play, character, count: 0 };
    entry.count += g._count._all;
    characters.set(key, entry);
  }

  const plays = new Map<number, { play: PlayRef; count: number }>();
  for (const g of playGroups) {
    const play = playByProduction.get(g.thousand_times_production_id ?? -1);
    if (!play) continue;
    const entry = plays.get(play.id) ?? { play, count: 0 };
    entry.count += g._count._all;
    plays.set(play.id, entry);
  }

  const top = <T extends { count: number }>(m: Map<unknown, T>) =>
    [...m.values()].sort((a, b) => b.count - a.count).slice(0, RANKING_SIZE);

  return { since: since.toISOString(), characters: top(characters), plays: top(plays) };
}
