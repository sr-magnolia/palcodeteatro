/**
 * Pure weekly-streak rules (Requirement 6.3). Weeks are Monday-based and UTC.
 * No imports so it can be unit-tested without a database.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

/** Monday 00:00 UTC of the week containing `d`. */
export function weekStart(d: Date): Date {
  const day = (d.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day));
}

/** Whole weeks from `from` to `to` (both Mondays). */
function weeksBetween(from: Date, to: Date): number {
  return Math.round((to.getTime() - from.getTime()) / WEEK_MS);
}

export type StreakState = { current_streak: number; last_activity_week: Date };

/**
 * New streak state after an action at `now`. First action starts at 1; another
 * action in the same week keeps it; the following week increments it; any longer
 * gap restarts it at 1.
 */
export function applyActivity(prev: StreakState | null, now: Date): StreakState {
  const week = weekStart(now);
  if (!prev) return { current_streak: 1, last_activity_week: week };
  const gap = weeksBetween(prev.last_activity_week, week);
  if (gap <= 0) return { current_streak: Math.max(prev.current_streak, 1), last_activity_week: prev.last_activity_week };
  if (gap === 1) return { current_streak: prev.current_streak + 1, last_activity_week: week };
  return { current_streak: 1, last_activity_week: week };
}

/**
 * Streak to display at `now`: the stored value while the last active week is the
 * current or the previous one, otherwise 0 (a full week passed with no activity).
 */
export function effectiveStreak(prev: StreakState | null, now: Date): number {
  if (!prev) return 0;
  return weeksBetween(prev.last_activity_week, weekStart(now)) <= 1 ? prev.current_streak : 0;
}

/** True if the user already has activity in the current week. */
export function activeThisWeek(prev: StreakState | null, now: Date): boolean {
  return !!prev && weeksBetween(prev.last_activity_week, weekStart(now)) <= 0;
}
