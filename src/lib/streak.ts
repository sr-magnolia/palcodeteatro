/**
 * Weekly streak persistence (Requirement 6.3). Any registered action (diary
 * entry, review, daily answer) calls `recordActivity`.
 */

import type { CognitoUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  activeThisWeek,
  applyActivity,
  effectiveStreak,
  type StreakState,
} from "@/lib/streak-logic";
import { ensureUser } from "@/lib/users";

export type StreakInfo = { current: number; active_this_week: boolean };

function toInfo(state: StreakState | null, now: Date): StreakInfo {
  return { current: effectiveStreak(state, now), active_this_week: activeThisWeek(state, now) };
}

export async function getStreak(userId: number, now = new Date()): Promise<StreakInfo> {
  const row = await prisma.streak.findUnique({ where: { user_id: userId } });
  return toInfo(row, now);
}

/** Registers an action for the user and returns the updated streak. */
export async function recordActivityForUserId(userId: number, now = new Date()): Promise<StreakInfo> {
  const next = await prisma.$transaction(async (tx) => {
    const prev = await tx.streak.findUnique({ where: { user_id: userId } });
    const state = applyActivity(prev, now);
    await tx.streak.upsert({
      where: { user_id: userId },
      create: { user_id: userId, ...state },
      update: state,
    });
    return state;
  });
  return toInfo(next, now);
}

/**
 * Best-effort variant for endpoints whose main action already succeeded: a
 * streak failure is logged and never fails the request.
 */
export async function recordActivity(user: CognitoUser): Promise<void> {
  try {
    const row = await ensureUser(user);
    await recordActivityForUserId(row.id);
  } catch (err) {
    console.error("Failed to record streak activity", err);
  }
}
