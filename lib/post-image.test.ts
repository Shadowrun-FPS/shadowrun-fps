import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";

import { stripImageMetadata } from "./post-image";

const blank = (width: number, height: number) =>
  sharp({ create: { width, height, channels: 3, background: "#336699" } });

test("removes camera and location data from a photo", async () => {
  const photo = await blank(40, 20)
    .withExif({ IFD0: { Make: "Phone" }, IFD3: { GPSLatitudeRef: "N" } })
    .jpeg()
    .toBuffer();
  assert.ok((await sharp(photo).metadata()).exif);

  const cleaned = await sharp(await stripImageMetadata(photo, "jpg")).metadata();

  assert.equal(cleaned.exif, undefined);
  assert.equal(cleaned.format, "jpeg");
  assert.deepEqual([cleaned.width, cleaned.height], [40, 20]);
});

test("keeps a rotated photo upright once the rotation tag is gone", async () => {
  const sideways = await blank(40, 20).withMetadata({ orientation: 6 }).jpeg().toBuffer();

  const cleaned = await sharp(await stripImageMetadata(sideways, "jpg")).metadata();

  assert.deepEqual([cleaned.width, cleaned.height], [20, 40]);
  assert.equal(cleaned.orientation, undefined);
});

test("keeps every frame of an animated GIF", async () => {
  const frames = await Promise.all(
    ["#ff0000", "#0000ff"].map((background) =>
      sharp({ create: { width: 8, height: 8, channels: 3, background } }).png().toBuffer()
    )
  );
  const animation = await sharp(frames, { join: { animated: true } }).gif().toBuffer();

  const cleaned = await sharp(await stripImageMetadata(animation, "gif")).metadata();

  assert.equal(cleaned.pages, 2);
});

test("rejects a file that only starts like an image", async () => {
  const fake = new Uint8Array([0xff, 0xd8, 0xff, 1, 2, 3, 4]);
  await assert.rejects(stripImageMetadata(fake, "jpg"));
});
