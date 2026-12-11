/**
 * Pure rules for the identity games (Requirement 7.2): "La obra de las mil
 * veces" can be changed at most once every 30 days.
 */

export const THOUSAND_TIMES_LOCK_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Date until which the "mil veces" choice is locked, or null if it can be changed now. */
export function thousandTimesLockedUntil(
  updatedAt: Date | null | undefined,
  now: Date = new Date(),
): Date | null {
  if (!updatedAt) return null;
  const until = new Date(updatedAt.getTime() + THOUSAND_TIMES_LOCK_DAYS * DAY_MS);
  return until.getTime() > now.getTime() ? until : null;
}

/** Start of the rolling 7-day window used by the public weekly rankings. */
export function weekWindowStart(now: Date = new Date()): Date {
  return new Date(now.getTime() - 7 * DAY_MS);
}
