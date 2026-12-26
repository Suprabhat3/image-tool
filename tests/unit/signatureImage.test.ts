import sharp from "sharp";
import { expect, it } from "vitest";
import { inkBounds, liftInk } from "@/utils/signatureImage";
import { makeSignaturePhoto } from "../fixtures";

it("lifts ink off shadowed paper: paper is clear, ink is solid", async () => {
  const { data, info } = await sharp(await makeSignaturePhoto()).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const rgba = new Uint8ClampedArray(data);
  liftInk(rgba, info.width, info.height, [28, 63, 148]);
  const alpha = (x: number, y: number) => rgba[(y * info.width + x) * 4 + 3];

  // Paper, from the bright side to the shadowed side.
  for (const x of [20, 300, 600, 880]) expect(alpha(x, 40)).toBe(0);
  // The pen stroke starts at (200, 300) and ends at (700, 280).
  expect(alpha(202, 296)).toBeGreaterThan(200);
  expect(alpha(697, 279)).toBeGreaterThan(200);
  expect([...rgba.slice(0, 3)]).toEqual([28, 63, 148]);

  const box = inkBounds(rgba, info.width, info.height)!;
  expect(box.x).toBeGreaterThan(180);
  expect(box.x + box.width).toBeLessThan(720);
});

it("reports a blank picture as blank", () => {
  expect(inkBounds(new Uint8ClampedArray(4 * 100), 10, 10)).toBeNull();
});
