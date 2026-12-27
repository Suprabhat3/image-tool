import { expect, test, type Page } from "@playwright/test";
import { makeDocx, makePdf, makePhoto, makePptx, makeXlsx, qpdf } from "../fixtures";
import { PDF, choose } from "./helpers";

/** Names as phones and banks really write them: long, with the telling part at the end. */
const LONG = "Statement_of_Account_XXXXXXXX4821_01-11-2026_to_30-11-2026";
const PHOTO = "WhatsApp Image 2026-12-14 at 10.23.45 AM";
const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const POWERPOINT = "application/vnd.openxmlformats-officedocument.presentationml.presentation";

const pages = (n: number) => makePdf(Array.from({ length: n }, () => ({})));
const pdf = async (n = 12, name = LONG) => ({ name: `${name}.pdf`, mimeType: PDF, buffer: await pages(n) });
const photo = async (n = 1) => ({ name: `${PHOTO} (${n}).jpeg`, mimeType: "image/jpeg", buffer: await makePhoto() });

type Files = Parameters<typeof choose>[1][];
interface Case {
  path: string;
  files: () => Promise<Files>;
  /** Anything to set before starting. */
  before?: (page: Page) => Promise<void>;
  go?: RegExp;
  done?: RegExp;
}

const cases: Case[] = [
  { path: "/pdf-merge", files: async () => [await pdf(12), await pdf(3, `${LONG}_copy`), await pdf(1, "a")], go: /^Merge PDFs/, done: /^Download/ },
  { path: "/pdf-split", files: async () => [await pdf()], before: (p) => p.locator("label", { hasText: /every page|each page/i }).first().click(), go: /^Split/, done: /^Download all/ },
  { path: "/pdf-compress", files: async () => [await pdf()], go: /^Compress PDF/, done: /^(Download|Back to settings|Try)/ },
  { path: "/pdf-rotate", files: async () => [await pdf()], before: (p) => p.getByRole("button", { name: "Rotate page 1 right" }).click(), go: /^Create updated PDF/, done: /^Download/ },
  { path: "/pdf-page-numbers", files: async () => [await pdf()], go: /^Add page numbers/, done: /^Download/ },
  { path: "/pdf-to-word", files: async () => [await pdf()], go: /^Convert to Word/, done: /^Download/ },
  { path: "/pdf-to-jpg", files: async () => [await pdf()], go: /^Convert to JPG/, done: /^Download all/ },
  {
    path: "/sign-pdf",
    files: async () => [await pdf()],
    before: async (p) => {
      await p.getByRole("radio", { name: "Type" }).or(p.locator("label", { hasText: /^Type/ })).first().click();
      await p.getByLabel("Your name or initials").fill("Suman Kumar");
      await p.getByRole("button", { name: "Use this signature" }).click();
    },
    go: /^Finish PDF/,
    done: /^Download/,
  },
  { path: "/protect-pdf", files: async () => [await pdf()], before: (p) => p.getByLabel("Password to open the PDF").fill("a long enough password 123"), go: /^Protect PDF/, done: /^Download/ },
  {
    path: "/unlock-pdf",
    files: async () => [{ ...(await pdf(1)), buffer: (await qpdf(await pages(12), ["--encrypt", "--user-password=abc", "--owner-password=owner", "--bits=256", "--"]))! }],
    before: (p) => p.getByLabel("Password for this PDF").fill("abc"),
    go: /^Unlock PDF/,
    done: /^Download/,
  },
  { path: "/pdf-converter", files: async () => [await photo(1), await photo(2), await photo(3)], go: /^Create PDF/, done: /^Download/ },
  { path: "/scan-to-pdf", files: async () => [await photo(1), await photo(2)], go: /^Create PDF/, done: /^Download/ },
  { path: "/docs-to-pdf", files: async () => [{ name: `${LONG}.docx`, mimeType: WORD, buffer: await makeDocx("Quarterly summary") }], go: /^Convert to PDF/, done: /^Download/ },
  { path: "/excel-to-pdf", files: async () => [{ name: `${LONG}.xlsx`, mimeType: EXCEL, buffer: makeXlsx("Notebooks") }], go: /^Convert to PDF/, done: /^Download/ },
  { path: "/ppt-to-pdf", files: async () => [{ name: `${LONG}.pptx`, mimeType: POWERPOINT, buffer: await makePptx("Opening slide") }], go: /^Convert to PDF/, done: /^Download/ },
  { path: "/html-to-pdf", files: async () => [{ name: `${LONG}.html`, mimeType: "text/html", buffer: Buffer.from("<h1>Invoice</h1>") }], go: /^Create PDF/, done: /^Download/ },
  { path: "/markdown-to-pdf", files: async () => [{ name: `${LONG}.md`, mimeType: "text/markdown", buffer: Buffer.from("# Notes") }], go: /^Create PDF/, done: /^Download/ },
  { path: "/image-editor", files: async () => [await photo()], go: /^(Process|Apply|Save|Create|Compress|Make|Resize|Update|Finish)/, done: /^Download/ },
  { path: "/format-converter", files: async () => [await photo()], go: /^Convert to/, done: /^Download/ },
  { path: "/batch-process", files: async () => [await photo(1), await photo(2), await photo(3)], go: /^Process/, done: /^Download all/ },
  { path: "/compare", files: async () => [await photo(1)] },
];

/** Faults a person would see: things off the screen, text spilling out of buttons, names squeezed to nothing. */
const faultsAt = (page: Page, width: number) =>
  // The width is passed in: a phone's innerWidth grows with a page that is too wide, hiding the fault.
  page.evaluate((innerWidth) => {
    const found: string[] = [];
    const wide = document.documentElement.scrollWidth - innerWidth;
    if (wide > 0) found.push(`page scrolls sideways by ${wide}px`);
    const label = (el: Element) => (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 60);
    const scrolls = (el: Element) => {
      for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflowX)) return true;
      return false;
    };
    for (const el of document.querySelectorAll("main button, main a, main input:not([type=file]), main select, main label, main p, main h1, main h2, main h3")) {
      const box = el.getBoundingClientRect();
      if (box.width < 2 || box.height < 2 || !el.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      if (el.closest(".sr-only")) continue;
      if ((box.right > innerWidth + 1 || box.left < -1) && !scrolls(el)) found.push(`off screen: ${el.tagName} “${label(el)}”`);
      if (el.matches("button, a")) {
        const range = document.createRange();
        range.selectNodeContents(el);
        const inner = range.getBoundingClientRect();
        // Text cut with an ellipsis is still laid out in full.
        if (inner.width && !el.querySelector(".truncate") && (inner.right > box.right + 1 || inner.left < box.left - 1)) found.push(`spills out of its button by ${Math.round(inner.width - box.width)}px: “${label(el)}”`);
        if (el.matches(".target") && (box.width < 43.5 || box.height < 43.5)) found.push(`small to tap (${Math.round(box.width)}×${Math.round(box.height)}): “${label(el)}”`);
      }
    }
    for (const el of document.querySelectorAll<HTMLElement>("main p[title]")) {
      if (el.clientWidth < 130 && el.scrollHeight > 30) found.push(`name squeezed into ${el.clientWidth}px: “${label(el)}”`);
      if (el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 2) found.push(`name cut: “${label(el)}”`);
    }
    return [...new Set(found)].map((f) => `${innerWidth}px: ${f}`);
  }, width);

const HEIGHT = 640;
const WIDTHS = [320, 360];

/** Checked at both widths from one load, which is much faster than two runs. */
async function faults(page: Page, stage: string) {
  const found: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: HEIGHT });
    found.push(...(await faultsAt(page, width)).map((f) => `${stage}, ${f}`));
  }
  return found;
}

for (const c of cases) {
  test(`${c.path} fits a small phone`, async ({ page }, info) => {
    await page.setViewportSize({ width: 360, height: HEIGHT });
    await page.goto(c.path);
    const all = await faults(page, "start");
    await choose(page, ...(await c.files()));
    if (c.before) await c.before(page);
    const main = page.getByRole("main");
    const go = c.go && main.getByRole("button", { name: c.go }).last();
    if (go) await expect(go).toBeEnabled();
    await expect(page.getByText(/Drawing page|Checking…/)).toHaveCount(0);
    all.push(...(await faults(page, "files")));
    await page.screenshot({ path: info.outputPath("files.png"), fullPage: true });
    if (go) {
      await go.click();
      const done = main.getByRole("button", { name: c.done }).first();
      await expect(done).toBeVisible({ timeout: 30_000 }); // Office files take a while to lay out.
      const seen = () => done.evaluate((el) => el.getBoundingClientRect().top >= 0 && el.getBoundingClientRect().bottom <= innerHeight);
      await expect.poll(seen, { message: "the download is on the first screen" }).toBe(true);
      await expect(page.getByText(/Drawing page/)).toHaveCount(0);
      await page.screenshot({ path: info.outputPath("landing.png") });
      all.push(...(await faults(page, "result")));
    }
    expect(all).toEqual([]);
  });
}
