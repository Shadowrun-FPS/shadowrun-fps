import sharp from "sharp";
import type { DetectedImageType } from "@/lib/r2-media";

/**
 * Re-encodes an image without its metadata (camera, GPS location, comments).
 * Rotation recorded in the metadata is applied to the pixels first, so phone
 * photos stay upright. Animation is kept.
 */
export async function stripImageMetadata(
  bytes: Uint8Array,
  extension: DetectedImageType["extension"]
): Promise<Uint8Array> {
  const image = sharp(bytes, { animated: true });
  const { orientation = 1 } = await image.metadata();
  if (orientation > 1) image.autoOrient();

  // sharp writes no metadata unless asked to.
  if (extension === "jpg") image.jpeg({ quality: 90 });
  else if (extension === "png") image.png();
  else if (extension === "webp") image.webp({ quality: 90 });
  else image.gif();

  return image.toBuffer();
}
