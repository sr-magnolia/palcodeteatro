// ---------------------------------------------------------------------------
// RegionTag — displays a flag emoji + region label
// ---------------------------------------------------------------------------

type Region = "mx" | "us" | "intl";

interface RegionTagProps {
  region: Region;
  /** Use a compact display (flag only on mobile-ish, full label on wider). */
  compact?: boolean;
  className?: string;
}

const REGION_DATA: Record<Region, { flag: string; labelEs: string; labelEn: string }> =
  {
    mx: { flag: "🇲🇽", labelEs: "México", labelEn: "Mexico" },
    us: { flag: "🇺🇸", labelEs: "EE. UU.", labelEn: "U.S." },
    intl: { flag: "🌍", labelEs: "Internacional", labelEn: "International" },
  };

export function RegionTag({
  region,
  compact = false,
  className = "",
}: RegionTagProps) {
  const data = REGION_DATA[region];

  return (
    <span
      className={[
        "inline-flex items-center gap-1 rounded-full border border-palco-border bg-palco-surface-2 px-2 py-0.5 text-xs text-gray-300",
        className,
      ].join(" ")}
      title={data.labelEs}
    >
      <span aria-hidden="true">{data.flag}</span>
      {!compact && <span className="hidden sm:inline">{data.labelEs}</span>}
    </span>
  );
}
