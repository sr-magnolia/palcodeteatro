/**
 * S3 storage helpers (AWS SDK v3).
 *
 * - Production photos and play posters: private objects in BUCKET_NAME, read through
 *   short-lived pre-signed URLs.
 * - Generated share cards: public objects under `cards/` (see `uploadCard`
 *   in ./cards.ts); `publicCardUrl` builds their URL.
 *
 * Credentials come from the default AWS provider chain (IAM role on Amplify).
 */
import { randomUUID } from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { HttpError } from "@/lib/api";

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES: Record<string, { ext: string; magic: number[] }> = {
  "image/jpeg": { ext: "jpg", magic: [0xff, 0xd8, 0xff] },
  "image/png": { ext: "png", magic: [0x89, 0x50, 0x4e, 0x47] },
  "image/webp": { ext: "webp", magic: [0x52, 0x49, 0x46, 0x46] }, // "RIFF"
};
export const PRESIGN_TTL_SECONDS = 15 * 60;

let client: S3Client | null = null;

function mediaConfig() {
  const bucket = process.env.BUCKET_NAME;
  if (!bucket) throw new Error("Missing BUCKET_NAME.");
  const region = process.env.BUCKET_REGION ?? process.env.AWS_REGION ?? "us-west-2";
  return { bucket, region };
}

function s3(region: string): S3Client {
  return (client ??= new S3Client({ region }));
}

/** Validates declared type, size and file signature; throws HttpError otherwise. */
export function validatePhoto(bytes: Uint8Array, contentType: string): { ext: string } {
  const spec = PHOTO_TYPES[contentType];
  if (!spec) throw new HttpError(400, "Photo must be a JPEG, PNG or WebP image.");
  if (bytes.byteLength === 0) throw new HttpError(400, "Photo file is empty.");
  if (bytes.byteLength > PHOTO_MAX_BYTES) {
    throw new HttpError(400, `Photo must be at most ${PHOTO_MAX_BYTES / 1024 / 1024} MB.`);
  }
  if (!spec.magic.every((b, i) => bytes[i] === b)) {
    throw new HttpError(400, "File content does not match its declared image type.");
  }
  return { ext: spec.ext };
}

export function productionPhotoKey(productionId: number, ext: string): string {
  return `productions/${productionId}/${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
}

export function playPhotoKey(playId: number, ext: string): string {
  return `plays/${playId}/${Date.now()}-${randomUUID().slice(0, 8)}.${ext}`;
}

async function putImage(
  key: (ext: string) => string,
  bytes: Uint8Array,
  contentType: string,
): Promise<string> {
  const { ext } = validatePhoto(bytes, contentType);
  const { bucket, region } = mediaConfig();
  const objectKey = key(ext);
  await s3(region).send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: objectKey,
      Body: bytes,
      ContentType: contentType,
      CacheControl: "private, max-age=31536000, immutable",
    }),
  );
  return objectKey;
}

/** Uploads a validated production photo to the private media bucket; returns its key. */
export function uploadProductionPhoto(
  productionId: number,
  bytes: Uint8Array,
  contentType: string,
): Promise<string> {
  return putImage((ext) => productionPhotoKey(productionId, ext), bytes, contentType);
}

/** Uploads a validated play poster to the private media bucket; returns its key. */
export function uploadPlayPhoto(
  playId: number,
  bytes: Uint8Array,
  contentType: string,
): Promise<string> {
  return putImage((ext) => playPhotoKey(playId, ext), bytes, contentType);
}
export async function deleteMediaObject(key: string): Promise<void> {
  const { bucket, region } = mediaConfig();
  await s3(region).send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
}

/** Pre-signed GET URL for a private object. Returns null if storage is not configured. */
export async function presignedMediaUrl(
  key: string,
  expiresIn = PRESIGN_TTL_SECONDS,
): Promise<string | null> {
  if (!process.env.BUCKET_NAME) return null;
  const { bucket, region } = mediaConfig();
  return getSignedUrl(s3(region), new GetObjectCommand({ Bucket: bucket, Key: key }), {
    expiresIn,
  });
}

/** Public URL of a generated card (bucket policy exposes only the `cards/` prefix). */
export function publicCardUrl(key: string): string {
  const bucket = process.env.BUCKET_NAME;
  if (!bucket) throw new Error("Missing BUCKET_NAME.");
  const region = process.env.BUCKET_REGION ?? process.env.AWS_REGION ?? "us-west-2";
  const base =
    process.env.S3_CARDS_PUBLIC_URL?.replace(/\/+$/, "") ??
    `https://${bucket}.s3.${region}.amazonaws.com`;
  return `${base}/${key}`;
}
