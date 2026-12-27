import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { MAX_PIXELS, exportScale, pageImageName, withResolution } from "@/utils/pdfToImages";

describe("page images", () => {
  it("uses the wanted DPI unless the page is too big for a phone", () => {
    const a4 = { width: 595.28, height: 841.89 };
    expect(exportScale(a4, 300)).toBeCloseTo(300 / 72);
    const poster = { width: 2384, height: 3370 };
    const scale = exportScale(poster, 300);
    expect(scale).toBeLessThan(300 / 72);
    expect(poster.width * scale * poster.height * scale).toBeCloseTo(MAX_PIXELS, -2);
  });

  it("names files so they sort in page order", () => {
    expect(pageImageName("My.report.pdf", 2, 120, "image/jpeg")).toBe("My.report_page_003.jpg");
    expect(pageImageName("one.pdf", 0, 1, "image/png")).toBe("one_converted.png");
  });

  it.each(["jpeg", "png"] as const)("writes the DPI into a %s without changing its pixels", async (format) => {
    const plain = await sharp({ create: { width: 40, height: 30, channels: 3, background: "#a33" } })
      .toFormat(format)
      .toBuffer();
    const marked = withResolution(new Uint8Array(plain), 300);
    expect((await sharp(marked).metadata()).density).toBe(300);
    expect(await sharp(marked).raw().toBuffer()).toEqual(await sharp(plain).raw().toBuffer());
  });

  it("leaves anything unexpected alone", () => {
    const odd = new Uint8Array(50).fill(7);
    expect(withResolution(odd, 300)).toBe(odd);
  });
});
