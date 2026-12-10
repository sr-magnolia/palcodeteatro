/**
 * Shared utility helpers for Palco.
 */

/** Returns a string with the class names joined, filtering out falsy values. */
export function cn(...classes: (string | undefined | false | null)[]): string {
  return classes.filter(Boolean).join(" ");
}
