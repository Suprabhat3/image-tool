import { expect, test } from "@playwright/test";
import sharp from "sharp";
import { makeJbig2Pdf, makePdf } from "../fixtures";
import { readPdf } from "../readPdf";
import { PDF, choose, download } from "./helpers";

test.use({ serviceWorkers: "allow" });

test("once saved, passwords and scans work without a connection", async ({ page, context }) => {
  test.setTimeout(120_000);
  await page.goto("/offline");
  await page.getByRole("button", { name: /^Save for offline/ }).click();
  await expect(page.getByText("On. Every tool works on this device without internet.")).toBeVisible({ timeout: 90_000 });
  await context.setOffline(true);

  await page.goto("/protect-pdf");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makePdf([{}]) });
  await page.getByLabel("Password to open the PDF").fill("offline works");
  await page.getByRole("button", { name: "Protect PDF" }).click();
  const file = await download(page, /Download protected PDF/);
  expect(await readPdf(file.bytes, "offline works")).toHaveLength(1);

  await page.goto("/pdf-to-png");
  await choose(page, { name: "scan.pdf", mimeType: PDF, buffer: await makeJbig2Pdf() });
  await page.getByRole("button", { name: "Convert to PNG" }).click();
  const image = await download(page, /^Download PNG/);
  expect((await sharp(image.bytes).greyscale().stats()).channels[0].mean).toBeLessThan(10);
});
