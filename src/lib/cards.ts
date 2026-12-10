/**
 * Server-side rendering of shareable cards: Satori (tree → SVG), resvg
 * (SVG → PNG), `qrcode` for the profile QR and S3 for storage.
 *
 * Env: S3_CARDS_BUCKET (required), S3_CARDS_REGION or AWS_REGION (default us-east-1),
 * S3_CARDS_PUBLIC_URL (optional base URL, e.g. a CloudFront domain).
 */

import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Resvg } from "@resvg/resvg-js";
import QRCode from "qrcode";
import satori from "satori";
import type { ReactNode } from "react";
import {
  buildCardTree,
  CARD_FORMATS,
  type CardFormat,
  type CardMetadata,
  type CardType,
} from "@/lib/cards-logic";

type Font = { name: string; data: Buffer; weight: 400 | 700; style: "normal" };

let fontsPromise: Promise<Font[]> | null = null;

function loadFonts(): Promise<Font[]> {
  if (!fontsPromise) {
    const dir = path.join(process.cwd(), "node_modules", "@fontsource", "inter", "files");
    fontsPromise = Promise.all(
      ([400, 700] as const).map(async (weight) => ({
        name: "Inter",
        data: await readFile(path.join(dir, `inter-latin-${weight}-normal.woff`)),
        weight,
        style: "normal" as const,
      })),
    ).catch((err) => {
      fontsPromise = null;
      throw err;
    });
  }
  return fontsPromise;
}

export type RenderInput = {
  type: CardType;
  metadata: CardMetadata;
  format: CardFormat;
  handle: string;
  profileUrl: string;
};

export async function renderCardPng(input: RenderInput): Promise<Buffer> {
  const { width, height } = CARD_FORMATS[input.format];
  const qrDataUri = await QRCode.toDataURL(input.profileUrl, {
    margin: 1,
    width: 320,
    errorCorrectionLevel: "M",
  });
  const tree = buildCardTree({ ...input, qrDataUri });
  const svg = await satori(tree as unknown as ReactNode as never, {
    width,
    height,
    fonts: await loadFonts(),
  });
  return new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
}

// ---------------------------------------------------------------------------
// S3
// ---------------------------------------------------------------------------

let s3: S3Client | null = null;

function config() {
  const bucket = process.env.S3_CARDS_BUCKET;
  if (!bucket) throw new Error("Missing S3_CARDS_BUCKET.");
  const region = process.env.S3_CARDS_REGION ?? process.env.AWS_REGION ?? "us-east-1";
  const base =
    process.env.S3_CARDS_PUBLIC_URL?.replace(/\/+$/, "") ??
    `https://${bucket}.s3.${region}.amazonaws.com`;
  return { bucket, region, base };
}

export async function uploadCard(png: Buffer, key: string): Promise<string> {
  const { bucket, region, base } = config();
  s3 ??= new S3Client({ region });
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: png,
      ContentType: "image/png",
      CacheControl: "public, max-age=31536000, immutable",
    }),
  );
  return `${base}/${key}`;
}

export function cardKey(userId: number, type: CardType, format: CardFormat): string {
  return `cards/${userId}/${type}-${format}-${Date.now()}-${randomUUID().slice(0, 8)}.png`;
}
