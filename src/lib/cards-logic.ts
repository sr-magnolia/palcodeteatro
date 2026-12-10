/**
 * Pure logic for shareable cards: request validation and the Satori element
 * tree for each card type. No I/O here so it can be unit tested.
 */

export const CARD_TYPES = ["wrapped", "playbill", "game_result", "badge"] as const;
export type CardType = (typeof CARD_TYPES)[number];

export const CARD_FORMATS = {
  story: { width: 1080, height: 1920 }, // 9:16
  feed: { width: 1080, height: 1080 }, // 1:1
} as const;
export type CardFormat = keyof typeof CARD_FORMATS;

export type CardMetadata = Record<string, string>;

export type CardRequest = {
  card_type: CardType;
  metadata: CardMetadata;
  formats: CardFormat[];
};

const MAX_VALUE_LENGTH = 120;
const MAX_KEYS = 20;

/** Required metadata keys per card type. */
const REQUIRED_KEYS: Record<CardType, string[]> = {
  wrapped: ["year", "total_plays"],
  playbill: ["production_title"],
  game_result: ["game_title", "result"],
  badge: ["badge_name"],
};

export function isCardType(v: unknown): v is CardType {
  return typeof v === "string" && (CARD_TYPES as readonly string[]).includes(v);
}

export type ParseResult = { ok: true; value: CardRequest } | { ok: false; error: string };

/**
 * Validates the body of POST /api/cards/generate.
 * `format` is optional: "story" (default), "feed" or "both".
 * Metadata values are coerced to short strings (they are only rendered as text).
 */
export function parseCardRequest(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Body must be a JSON object." };
  }
  const { card_type, metadata, format } = body as Record<string, unknown>;

  if (!isCardType(card_type)) {
    return { ok: false, error: `card_type must be one of: ${CARD_TYPES.join(", ")}.` };
  }
  if (typeof metadata !== "object" || metadata === null || Array.isArray(metadata)) {
    return { ok: false, error: "metadata must be an object." };
  }

  const entries = Object.entries(metadata as Record<string, unknown>);
  if (entries.length > MAX_KEYS) {
    return { ok: false, error: `metadata accepts at most ${MAX_KEYS} keys.` };
  }

  const clean: CardMetadata = {};
  for (const [k, v] of entries) {
    if (typeof v === "string" || typeof v === "number") {
      const s = String(v).trim();
      if (s) clean[k] = s.slice(0, MAX_VALUE_LENGTH);
    }
  }

  const missing = REQUIRED_KEYS[card_type].filter((k) => !clean[k]);
  if (missing.length > 0) {
    return { ok: false, error: `metadata is missing: ${missing.join(", ")}.` };
  }

  let formats: CardFormat[];
  if (format === undefined || format === "story") formats = ["story"];
  else if (format === "feed") formats = ["feed"];
  else if (format === "both") formats = ["story", "feed"];
  else return { ok: false, error: 'format must be "story", "feed" or "both".' };

  return { ok: true, value: { card_type, metadata: clean, formats } };
}

// ---------------------------------------------------------------------------
// Satori element tree (plain objects, no JSX)
// ---------------------------------------------------------------------------

export type CardNode = {
  type: string;
  props: { style?: Record<string, unknown>; children?: unknown; [k: string]: unknown };
};

const GOLD = "#d4a537";
const BG = "#12060a";
const CREAM = "#f6ecd9";

function el(
  type: string,
  style: Record<string, unknown>,
  children?: unknown,
  extra: Record<string, unknown> = {},
): CardNode {
  return { type, props: { ...extra, style, children } };
}

function text(value: string, size: number, color: string, weight: 400 | 700 = 400): CardNode {
  return el("div", { fontSize: size, color, fontWeight: weight, textAlign: "center", display: "flex" }, value);
}

type Body = { eyebrow: string; title: string; lines: string[] };

function bodyFor(type: CardType, m: CardMetadata): Body {
  switch (type) {
    case "wrapped":
      return {
        eyebrow: `PALCO WRAPPED ${m.year}`,
        title: `${m.total_plays} funciones`,
        lines: [
          m.countries ? `${m.countries} ${m.countries === "1" ? "país" : "países"}` : undefined,
          m.top_genre ? `Género favorito: ${m.top_genre}` : undefined,
          m.top_production
            ? `Mejor valorada: ${m.top_production}${m.top_score ? ` ★ ${m.top_score}` : ""}`
            : undefined,
          m.top_theater,
          m.top_city,
        ].filter((v): v is string => !!v),
      };
    case "playbill":
      return {
        eyebrow: "PLAYBILL",
        title: m.production_title,
        lines: [m.theater, m.seen_at, m.rating ? `★ ${m.rating}` : undefined].filter(
          (v): v is string => !!v,
        ),
      };
    case "game_result":
      return { eyebrow: m.game_title.toUpperCase(), title: m.result, lines: m.detail ? [m.detail] : [] };
    case "badge":
      return {
        eyebrow: "INSIGNIA DESBLOQUEADA",
        title: m.badge_name,
        lines: m.description ? [m.description] : [],
      };
  }
}

export type CardTreeInput = {
  type: CardType;
  metadata: CardMetadata;
  format: CardFormat;
  /** Display handle of the owner, e.g. "@maria". */
  handle: string;
  /** Public profile URL encoded in the QR (shown as text too). */
  profileUrl: string;
  /** PNG data URI of the QR code. */
  qrDataUri: string;
};

export function buildCardTree(input: CardTreeInput): CardNode {
  const { width, height } = CARD_FORMATS[input.format];
  const story = input.format === "story";
  const body = bodyFor(input.type, input.metadata);
  const qrSize = story ? 280 : 200;

  const logo = el(
    "div",
    {
      display: "flex",
      alignItems: "center",
      padding: "12px 32px",
      border: `3px solid ${GOLD}`,
      borderRadius: 999,
    },
    text("PALCO", story ? 48 : 40, GOLD, 700),
  );

  const main = el(
    "div",
    { display: "flex", flexDirection: "column", alignItems: "center", padding: "0 80px", gap: 28 },
    [
      text(body.eyebrow, story ? 40 : 32, GOLD, 700),
      text(body.title, story ? 96 : 72, CREAM, 700),
      ...body.lines.map((l) => text(l, story ? 44 : 34, CREAM)),
    ],
  );

  const footer = el("div", { display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }, [
    el(
      "div",
      { display: "flex", padding: 12, background: "#ffffff", borderRadius: 16 },
      el("img", { width: qrSize, height: qrSize }, undefined, {
        src: input.qrDataUri,
        width: qrSize,
        height: qrSize,
      }),
    ),
    text(input.handle, story ? 40 : 30, CREAM, 700),
  ]);

  return el(
    "div",
    {
      width,
      height,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "space-between",
      padding: story ? "140px 0" : "70px 0",
      background: BG,
      fontFamily: "Inter",
    },
    [logo, main, footer],
  );
}
