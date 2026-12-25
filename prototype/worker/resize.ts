import { mkdir, rename } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { MAX_SIDE } from "./limits.ts";

export const WIDTHS = [480, 960, 1600] as const;
export const MAX_PIXELS = 24_000_000;
export { MAX_SIDE };

/** Interlaced 16-bit PNG files are decoded whole; above this size they break the memory target. */
const MAX_DEEP_INTERLACED_BYTES = 96_000_000;
const FORMATS = new Set(["jpeg", "png", "webp"]);

/** The file itself is the problem, so trying again cannot help. */
export class BadImage extends Error {}

// One image at a time, one thread, no cache: memory matters more than speed here.
sharp.concurrency(1);
sharp.cache(false);

function open(input: string) {
  return sharp(input, { limitInputPixels: MAX_PIXELS });
}

export async function resizeImage(input: string, outDir: string) {
  const meta = await open(input)
    .metadata()
    .catch((cause: unknown) => {
      throw new BadImage("The file is not a readable image.", { cause });
    });
  if (!FORMATS.has(meta.format ?? "")) throw new BadImage("Only JPEG, PNG and WebP are supported.");
  const { width, height } = meta.autoOrient;
  if (width * height > MAX_PIXELS) throw new BadImage("The image is larger than 24 megapixels.");

  const deepInterlaced = meta.format === "png" && meta.isProgressive && meta.depth === "ushort";
  if (deepInterlaced && width * height * meta.channels * 2 > MAX_DEEP_INTERLACED_BYTES) {
    throw new BadImage(
      "This 16-bit interlaced PNG is too large. Save it without interlacing, or as 8-bit.",
    );
  }

  await mkdir(outDir, { recursive: true });
  for (const target of WIDTHS) {
    const partial = join(outDir, `${target}.tmp`);
    await open(input)
      .autoOrient()
      // A very tall picture is made narrower than asked, so that it still fits.
      .resize({ width: target, height: MAX_SIDE, fit: "inside", withoutEnlargement: true })
      .webp()
      .toFile(partial)
      .catch((error: NodeJS.ErrnoException) => {
        // A full disk can be fixed, a damaged file cannot.
        if (/no space|ENOSPC|EACCES|EMFILE|EIO/i.test(error.message)) throw error;
        throw new BadImage("The image is damaged.", { cause: error });
      });
    await rename(partial, join(outDir, `${target}.webp`));
  }
  return { width, height };
}
