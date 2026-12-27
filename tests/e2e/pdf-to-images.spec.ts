import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import sharp from "sharp";
import { makeJbig2Pdf, makePdf, makeRestrictedPdf } from "../fixtures";
import { PDF, choose, download, named } from "./helpers";

test("every page as JPG, in a ZIP", async ({ page }, info) => {
  const sent: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && sent.push(r.url()));
  await page.goto("/pdf-to-jpg");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makePdf([{}, { rotate: 90 }, {}]) });
  await expect(page.getByText("Makes 3 JPG images.")).toBeVisible();
  await expect(page.getByText("Drawing pages…")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("settings.png"), fullPage: true });
  await page.getByRole("button", { name: "Convert to JPG" }).click();
  await expect(page.getByRole("heading", { name: "3 JPG images are ready" })).toBeFocused();
  await page.screenshot({ path: info.outputPath("result.png"), fullPage: true });

  const file = await download(page, /Download all/);
  expect(file.name).toMatch(named("a_images", "zip"));
  const zip = await JSZip.loadAsync(file.bytes);
  expect(Object.keys(zip.files)).toEqual(["a_page_1.jpg", "a_page_2.jpg", "a_page_3.jpg"]);
  const sizes = await Promise.all(
    Object.values(zip.files).map(async (f) => sharp(await f.async("uint8array")).metadata()),
  );
  expect(sizes.map((m) => [m.format, m.width, m.height, m.density])).toEqual([
    ["jpeg", 1240, 1754, 150],
    ["jpeg", 1754, 1240, 150],
    ["jpeg", 1240, 1754, 150],
  ]);
  const { channels } = await sharp(await zip.file("a_page_1.jpg")!.async("uint8array")).greyscale().stats();
  expect(channels[0].min).toBeLessThan(60);
  expect(channels[0].max).toBeGreaterThan(250);
  expect(sent).toEqual([]);
});

test("one picked page as PNG, from a PDF that limits copying", async ({ page }) => {
  await page.goto("/pdf-to-png");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makeRestrictedPdf(await makePdf([{}, {}])) });
  await page.locator("label", { hasText: "Pick pages" }).click();
  await expect(page.getByRole("button", { name: "Convert to PNG" })).toBeDisabled();
  await page.getByRole("button", { name: "Page 2" }).click();
  await page.getByRole("button", { name: "Convert to PNG" }).click();
  const file = await download(page, /^Download PNG/);
  expect(file.name).toMatch(named("a_page_2", "png"));
  expect(await sharp(file.bytes).metadata()).toMatchObject({ format: "png", width: 1240, density: 150 });
});

test("300 DPI is ready on its page", async ({ page }) => {
  await page.goto("/pdf-to-jpg-300-dpi");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makePdf([{}]) });
  await page.getByRole("button", { name: "Convert to JPG" }).click();
  const file = await download(page, /^Download JPG/);
  expect(file.name).toMatch(named("a_converted", "jpg"));
  expect(await sharp(file.bytes).metadata()).toMatchObject({ width: 2479, height: 3508, density: 300 });
});

test("a JBIG2 scan doesn't come out blank", async ({ page }) => {
  await page.goto("/pdf-to-png");
  await choose(page, { name: "scan.pdf", mimeType: PDF, buffer: await makeJbig2Pdf() });
  await page.getByRole("button", { name: "Convert to PNG" }).click();
  const { bytes } = await download(page, /^Download PNG/);
  const { channels } = await sharp(bytes).greyscale().stats();
  expect(channels[0].mean).toBeLessThan(10);
});
