type RunKey = "runFrom" | "runFromOpen" | "runUntil" | "runUnknown";
type RunTranslator = (key: RunKey, values?: Record<string, string>) => string;

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(iso),
  );
}

/** Human-readable run dates ("From X to Y") using the `production` messages. */
export function formatRunDates(
  start: string | null,
  end: string | null,
  locale: string,
  tr: RunTranslator,
): string {
  if (start && end) {
    return tr("runFrom", { start: formatDate(start, locale), end: formatDate(end, locale) });
  }
  if (start) return tr("runFromOpen", { start: formatDate(start, locale) });
  if (end) return tr("runUntil", { end: formatDate(end, locale) });
  return tr("runUnknown");
}
