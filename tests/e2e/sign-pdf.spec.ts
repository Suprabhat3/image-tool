import { expect, test, type Page } from "@playwright/test";
import { makePdf, makeSignaturePhoto } from "../fixtures";
import { readPdf } from "../readPdf";
import { PDF, choose, download, named } from "./helpers";

const mark = (page: Page) => page.locator("[data-mark]");
const stage = (page: Page) => page.getByTestId("sign-stage");

/** Where a mark sits on the page on screen, as fractions. */
async function onScreen(page: Page) {
  const p = (await stage(page).boundingBox())!;
  const m = (await mark(page).boundingBox())!;
  // The page has a 1px border.
  return { x: (m.x - p.x - 1) / (p.width - 2), y: (m.y - p.y - 1) / (p.height - 2), w: m.width / (p.width - 2) };
}

async function draw(page: Page) {
  const pad = page.getByRole("img", { name: /signature pad/i });
  await pad.scrollIntoViewIfNeeded();
  const b = (await pad.boundingBox())!;
  await page.mouse.move(b.x + b.width * 0.2, b.y + b.height * 0.6);
  await page.mouse.down();
  for (let i = 1; i <= 24; i++) {
    await page.mouse.move(b.x + b.width * (0.2 + i * 0.024), b.y + b.height * (0.5 + 0.25 * Math.sin(i * 0.9)));
  }
  await page.mouse.up();
  await page.getByRole("button", { name: "Use this signature" }).click();
}

test("draw, drag, resize, and the PDF matches the screen", async ({ page }, info) => {
  const errors: string[] = [];
  // Blocking the service worker (see playwright.config.ts) makes its registration fail; that one is ours.
  page.on("pageerror", (e) => !/reading 'addEventListener'/.test(e.message) && errors.push(e.message));
  const sent: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && sent.push(r.url()));

  await page.goto("/sign-pdf");
  // A page turned by 90°: the case that is easiest to get wrong.
  await choose(page, { name: "lease.pdf", mimeType: PDF, buffer: await makePdf([{}, { rotate: 90 }]) });
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByAltText("Page 2")).toBeVisible();
  await page.screenshot({ path: info.outputPath("maker.png"), fullPage: true });
  await draw(page);
  await expect(mark(page)).toBeFocused();

  const before = await onScreen(page);
  const box = (await mark(page).boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + 60, box.y + box.height / 2 + 30, { steps: 5 });
  await page.mouse.up();
  const dragged = await onScreen(page);
  expect(dragged.x).toBeGreaterThan(before.x + 0.05);
  expect(dragged.y).toBeGreaterThan(before.y + 0.03);

  const grip = (await page.getByTestId("resize-handle").boundingBox())!;
  await page.mouse.move(grip.x + 8, grip.y + 8);
  await page.mouse.down();
  await page.mouse.move(grip.x + 48, grip.y + 20, { steps: 5 });
  await page.mouse.up();
  const placed = await onScreen(page);
  expect(placed.w).toBeGreaterThan(dragged.w + 0.03);
  expect(placed.x).toBeCloseTo(dragged.x, 2);
  await page.screenshot({ path: info.outputPath("placed.png"), fullPage: true });

  await page.getByRole("button", { name: "Finish PDF" }).click();
  await expect(page.getByRole("heading", { name: "Your PDF is signed" })).toBeVisible();
  await expect(page.getByAltText("Page 2")).toBeVisible();
  await page.screenshot({ path: info.outputPath("result.png"), fullPage: true });
  const file = await download(page, /Download signed PDF/);
  expect(file.name).toMatch(named("lease_signed", "pdf"));
  const [first, second] = await readPdf(file.bytes);
  expect(first.images).toHaveLength(0);
  expect(second.images).toHaveLength(1);
  expect(second.images[0].upright).toBe(true);
  expect(second.images[0].x).toBeCloseTo(placed.x, 2);
  expect(second.images[0].y).toBeCloseTo(placed.y, 2);
  expect(second.images[0].w).toBeCloseTo(placed.w, 2);

  expect(errors).toEqual([]);
  expect(sent).toEqual([]);
});

test("initials on every page, by keyboard, with undo", async ({ page }) => {
  await page.goto("/add-initials-to-pdf");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makePdf([{}, {}, { width: 842, height: 595 }]) });
  await page.getByLabel("Your name or initials").fill("SK");
  await page.getByRole("button", { name: "Use this signature" }).click();
  await expect(mark(page)).toBeFocused();

  const before = await onScreen(page);
  await page.keyboard.press("Shift+ArrowRight");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("+");
  const after = await onScreen(page);
  expect(after.x).toBeCloseTo(before.x + 0.05, 2);
  expect(after.y).toBeCloseTo(before.y - 0.01, 2);
  expect(after.w).toBeCloseTo(before.w + 0.02, 2);

  await page.getByRole("button", { name: "Put on every page" }).click();
  await mark(page).focus();
  await page.keyboard.press("Delete");
  await expect(mark(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(mark(page)).toHaveCount(1);

  await page.getByRole("button", { name: "Finish PDF" }).click();
  const pages = await readPdf((await download(page, /Download signed PDF/)).bytes);
  expect(pages.map((p) => p.images.length)).toEqual([1, 1, 1]);
});

test("signature from a photo, plus a date in any language", async ({ page }, info) => {
  await page.goto("/add-signature-image-to-pdf");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makePdf([{}]) });
  await expect(page.getByText("Make your signature")).toBeVisible();
  await choose(page, { name: "sig.jpg", mimeType: "image/jpeg", buffer: await makeSignaturePhoto() });
  await expect(page.getByAltText("Your signature with the paper removed")).toBeVisible();
  await page.getByRole("button", { name: "Use this signature" }).click();
  await expect(mark(page)).toHaveCount(1);

  await page.getByRole("button", { name: "Date" }).click();
  await expect(page.getByLabel("Text to add")).toHaveValue(new RegExp(String(new Date().getFullYear())));
  await page.getByLabel("Text to add").fill("दिनांक 26/12/2026");
  await page.keyboard.press("Enter");
  await expect(mark(page)).toHaveCount(2);
  const [signature, date] = [(await mark(page).nth(0).boundingBox())!, (await mark(page).nth(1).boundingBox())!];
  expect(date.y).toBeGreaterThan(signature.y + signature.height);
  await page.screenshot({ path: info.outputPath("photo-and-date.png"), fullPage: true });

  await page.getByRole("button", { name: "Finish PDF" }).click();
  const [only] = await readPdf((await download(page, /Download signed PDF/)).bytes);
  expect(only.images).toHaveLength(2);
});

test("a broken PDF is explained", async ({ page }) => {
  await page.goto("/sign-pdf");
  await choose(page, { name: "bad.pdf", mimeType: PDF, buffer: Buffer.from("nope") });
  await expect(page.getByText("“bad.pdf” can’t be signed")).toBeVisible();
});
