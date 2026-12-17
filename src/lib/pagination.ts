/** A page number, or "gap" for a "…" between non-adjacent page numbers. */
export type PageItem = number | "gap";

/**
 * Page numbers to show in a paginator: always the first and last page, plus
 * `siblings` pages on each side of the current one, with "gap" in between.
 */
export function pageItems(current: number, totalPages: number, siblings = 1): PageItem[] {
  if (totalPages < 1) return [];
  const page = Math.min(Math.max(current, 1), totalPages);
  const wanted = new Set<number>([1, totalPages]);
  for (let p = page - siblings; p <= page + siblings; p++) {
    if (p >= 1 && p <= totalPages) wanted.add(p);
  }
  const sorted = [...wanted].sort((a, b) => a - b);
  const items: PageItem[] = [];
  sorted.forEach((p, i) => {
    const prev = sorted[i - 1];
    if (prev !== undefined) {
      if (p - prev === 2) items.push(prev + 1);
      else if (p - prev > 2) items.push("gap");
    }
    items.push(p);
  });
  return items;
}

export function totalPagesFor(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}

/** Page sizes offered for the daily-question list (client-safe: no server imports here). */
export const QUESTION_PAGE_SIZES = [10, 20, 50] as const;
export const DEFAULT_QUESTION_PAGE_SIZE = 10;
