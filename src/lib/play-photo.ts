/**
 * Pre-signed poster URL for a play. Never throws: a storage hiccup must not
 * break the catalog, the play just renders without its poster.
 */
import { presignedMediaUrl } from "@/lib/storage";

export async function playPhotoUrl(photoKey: string | null | undefined): Promise<string | null> {
  if (!photoKey) return null;
  try {
    return await presignedMediaUrl(photoKey);
  } catch (e) {
    console.error("Could not sign play photo URL", e);
    return null;
  }
}
