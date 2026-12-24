type RunKey = "runFrom" | "runFromOpen" | "runUntil" | "runUnknown";
type RunTranslator = (key: RunKey, values?: Record<string, string>) => string;

export function formatDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(
    new Date(iso),
  );
}

/** A performance start in the theater's time zone (UTC, labelled, when the theater has none). */
export function formatPerformance(iso: string, locale: string, timeZone: string | null): string {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: timeZone ?? "UTC",
    ...(timeZone ? {} : { timeZoneName: "short" as const }),
  }).format(new Date(iso));
}

/** "$150 – $450" style range; null when no price is set or the currency is unusable. */
export function formatPrice(
  min: string | null | undefined,
  max: string | null | undefined,
  currency: string | null | undefined,
  locale: string,
): string | null {
  if ((min == null && max == null) || !currency) return null;
  let fmt: Intl.NumberFormat;
  try {
    fmt = new Intl.NumberFormat(locale, { style: "currency", currency });
  } catch {
    return null;
  }
  const lo = min == null ? null : fmt.format(Number(min));
  const hi = max == null ? null : fmt.format(Number(max));
  if (lo && hi) return lo === hi ? lo : `${lo} – ${hi}`;
  return (lo ?? hi) as string;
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
