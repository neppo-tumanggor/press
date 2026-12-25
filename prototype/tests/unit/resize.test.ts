import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import * as fc from "fast-check";
import sharp from "sharp";
import { BadImage, resizeImage, WIDTHS } from "../../worker/resize.ts";
import { tempDir } from "./helpers.ts";

async function picture(width: number, height: number, format: "jpeg" | "png" | "webp" | "gif") {
  const path = join(tempDir(), `source.${format}`);
  const create = { width, height, channels: 3 as const, background: "#3b82f6" };
  await sharp({ create, limitInputPixels: false }).toFormat(format).toFile(path);
  return path;
}

describe("resizeImage", () => {
  // P2: never wider than asked or than the original, same shape to within 1 pixel.
  test("P2: keeps the shape and never enlarges", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 1, max: 2500 }),
        fc.integer({ min: 1, max: 2500 }),
        fc.constantFrom("jpeg" as const, "png" as const, "webp" as const),
        async (width, height, format) => {
          const out = tempDir();
          await resizeImage(await picture(width, height, format), out);
          for (const target of WIDTHS) {
            const result = await sharp(join(out, `${target}.webp`)).metadata();
            expect(result.format).toBe("webp");
            expect(result.width).toBe(Math.min(width, target));
            const expected = (height * Math.min(width, target)) / width;
            expect(Math.abs(result.height - Math.max(1, expected))).toBeLessThanOrEqual(1);
          }
        },
      ),
      { numRuns: 25 },
    );
  }, 120_000);

  // WebP cannot be more than 16383 pixels on a side.
  test("makes narrower versions of a very tall picture", async () => {
    const out = tempDir();
    await resizeImage(await picture(1000, 20000, "png"), out);
    for (const target of WIDTHS) {
      const result = await sharp(join(out, `${target}.webp`)).metadata();
      expect(result.width).toBeLessThanOrEqual(Math.min(1000, target));
      expect(result.height).toBeLessThanOrEqual(16383);
      expect(Math.abs(result.height - result.width * 20)).toBeLessThanOrEqual(20);
    }
  }, 60_000);

  test("accepts exactly 24 megapixels and rejects more", async () => {
    await expect(resizeImage(await picture(6000, 4000, "jpeg"), tempDir())).resolves.toBeDefined();
    const tooLarge = await picture(6000, 4001, "jpeg");
    await expect(resizeImage(tooLarge, tempDir())).rejects.toBeInstanceOf(BadImage);
  }, 60_000);

  // Such a file has to be held in memory whole, at 8 bytes a pixel with transparency.
  test("rejects only large 16-bit interlaced PNG files", async () => {
    const deep = async (width: number, height: number, progressive: boolean) => {
      const path = join(tempDir(), "deep.png");
      const create = { width, height, channels: 4 as const, background: "#3b82f680" };
      await sharp({ create }).toColourspace("rgb16").png({ progressive }).toFile(path);
      return path;
    };
    // 4000 x 3000 x 4 channels x 2 bytes is exactly the limit of 96 MB.
    await expect(resizeImage(await deep(4000, 3000, true), tempDir())).resolves.toBeDefined();
    await expect(resizeImage(await deep(4000, 3001, true), tempDir())).rejects.toThrow("16-bit");
    await expect(resizeImage(await deep(4000, 3001, false), tempDir())).resolves.toBeDefined();
  }, 60_000);

  test("rejects damaged and unsupported files", async () => {
    const dir = tempDir();
    await Bun.write(join(dir, "text.jpg"), "not an image");
    const whole = await Bun.file(await picture(800, 600, "jpeg")).bytes();
    await Bun.write(join(dir, "cut.jpg"), whole.slice(0, whole.length / 2));
    for (const input of [
      join(dir, "text.jpg"),
      join(dir, "cut.jpg"),
      await picture(10, 10, "gif"),
    ]) {
      await expect(resizeImage(input, tempDir())).rejects.toBeInstanceOf(BadImage);
    }
  });
});
