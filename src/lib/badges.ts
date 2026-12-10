/**
 * Badge persistence and passport data (Requirement 7.5).
 */

import type { CognitoUser } from "@/lib/auth";
import {
  buildStops,
  evaluateBadges,
  isPassportMapActive,
  type BadgeSlug,
  type PassportEntry,
  type PassportStop,
} from "@/lib/badges-logic";
import { prisma } from "@/lib/prisma";
import { ensureUser } from "@/lib/users";

export type UserBadgeInfo = {
  slug: string;
  name_es: string;
  name_en: string;
  icon: string;
  earned_at: string;
};

export type BadgesResponse = {
  badges: UserBadgeInfo[];
  passport: { map_active: boolean; stops: PassportStop[]; total: number };
};

/** Diary entries of a Cognito user, reduced to what the badge rules need. */
async function loadPassportEntries(userSub: string): Promise<PassportEntry[]> {
  const rows = await prisma.diaryEntry.findMany({
    where: { user_sub: userSub },
    select: {
      seen_country: true,
      seen_city: true,
      production: { select: { play_id: true, country: true, city: true } },
      theater: { select: { country: true, city: true, is_alternative_venue: true } },
    },
  });
  return rows.map((r) => ({
    play_id: r.production.play_id,
    country: r.seen_country || r.theater?.country || r.production.country,
    city: r.seen_city || r.theater?.city || r.production.city,
    is_alternative_venue: r.theater?.is_alternative_venue ?? false,
  }));
}

/**
 * Unlocks every badge the user now qualifies for. Returns the slugs that were
 * newly earned by this call.
 */
export async function awardBadgesForUser(userId: number, userSub: string): Promise<BadgeSlug[]> {
  const earned = evaluateBadges(await loadPassportEntries(userSub));
  if (earned.length === 0) return [];

  const badges = await prisma.badge.findMany({ where: { slug: { in: earned } } });
  if (badges.length === 0) return [];

  const created = await prisma.userBadge.createManyAndReturn({
    data: badges.map((b) => ({ user_id: userId, badge_id: b.id })),
    skipDuplicates: true,
    select: { badge_id: true },
  });
  const newIds = new Set(created.map((c) => c.badge_id));
  return badges.filter((b) => newIds.has(b.id)).map((b) => b.slug as BadgeSlug);
}

/** Best-effort: a badge failure is logged and never fails the diary request. */
export async function awardBadges(user: CognitoUser): Promise<BadgeSlug[]> {
  try {
    const row = await ensureUser(user);
    return await awardBadgesForUser(row.id, user.sub);
  } catch (err) {
    console.error("Failed to award badges", err);
    return [];
  }
}

/** Badges and passport map data for a `users.id`; null if the user does not exist. */
export async function getBadgesResponse(userId: number): Promise<BadgesResponse | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { cognito_sub: true },
  });
  if (!user) return null;

  const [rows, entries] = await Promise.all([
    prisma.userBadge.findMany({
      where: { user_id: userId },
      include: { badge: true },
      orderBy: { earned_at: "asc" },
    }),
    loadPassportEntries(user.cognito_sub),
  ]);

  return {
    badges: rows.map((r) => ({
      slug: r.badge.slug,
      name_es: r.badge.name_es,
      name_en: r.badge.name_en,
      icon: r.badge.icon,
      earned_at: r.earned_at.toISOString(),
    })),
    passport: {
      map_active: isPassportMapActive(entries),
      stops: buildStops(entries),
      total: entries.length,
    },
  };
}
