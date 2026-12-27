import { expect, test } from "@playwright/test";
import JSZip from "jszip";
import { makeDocx, makePdf, makePhoto, makePptx, makeXlsx } from "../fixtures";
import { darkestShade, readPdf } from "../readPdf";
import { PDF, choose, download, named } from "./helpers";

const WORD = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const EXCEL = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const POWERPOINT = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
const squash = (s: string) => s.replace(/\s+/g, "");

/**
 * Each converter gets a real file and must hand back a PDF with its content in it.
 * Without `text`, the page is a picture by design, so the picture must not be blank.
 */
const toPdf = [
  { path: "/docs-to-pdf", name: "a.docx", mimeType: WORD, make: () => makeDocx("Quarterly summary"), go: "Convert to PDF", text: "Quarterly summary" },
  { path: "/excel-to-pdf", name: "a.xlsx", mimeType: EXCEL, make: async () => makeXlsx("Notebooks"), go: "Convert to PDF", text: "Notebooks" },
  { path: "/ppt-to-pdf", name: "a.pptx", mimeType: POWERPOINT, make: () => makePptx("Opening slide"), go: "Convert to PDF", text: "Opening slide" },
  { path: "/html-to-pdf", name: "a.html", mimeType: "text/html", make: async () => Buffer.from("<h1>Invoice heading</h1>"), go: "Create PDF", text: null },
  { path: "/markdown-to-pdf", name: "a.md", mimeType: "text/markdown", make: async () => Buffer.from("# Meeting notes"), go: "Create PDF", text: null },
  { path: "/pdf-converter", name: "a.jpg", mimeType: "image/jpeg", make: () => makePhoto(), go: /(Create|Make|Convert).*PDF/, text: null },
];

for (const c of toPdf) {
  test(`${c.path} makes a readable PDF`, async ({ page }) => {
    await page.goto(c.path);
    await choose(page, { name: c.name, mimeType: c.mimeType, buffer: await c.make() });
    await page.getByRole("main").getByRole("button", { name: c.go }).last().click();
    const { bytes } = await download(page, /^Download PDF/);
    const pages = await readPdf(bytes);
    expect(pages.length).toBeGreaterThan(0);
    if (c.text) expect(squash(pages.map((p) => p.text).join(" "))).toContain(squash(c.text));
    else {
      expect(pages[0].images.length).toBeGreaterThan(0);
      expect(await darkestShade(bytes)).toBeLessThan(160);
    }
  });
}

test("/pdf-to-word keeps the text", async ({ page }) => {
  await page.goto("/pdf-to-word");
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer: await makePdf([{}, {}]) });
  await page.getByRole("button", { name: "Convert to Word" }).click();
  const zip = await JSZip.loadAsync((await download(page, /Download Word file/)).bytes);
  const xml = await zip.file("word/document.xml")!.async("string");
  expect(xml).toContain("Page 1");
  expect(xml).toContain("Page 2");
});

test("/pdf-merge joins files", async ({ page }) => {
  await page.goto("/pdf-merge");
  const buffer = await makePdf([{}, {}]);
  await choose(page, { name: "a.pdf", mimeType: PDF, buffer }, { name: "b.pdf", mimeType: PDF, buffer });
  await page.getByRole("button", { name: "Merge PDFs" }).click();
  const first = await download(page, /Download merged PDF/);
  expect(await readPdf(first.bytes)).toHaveLength(4);
  // Again: a new name, or the browser asks what to do about the existing file.
  const second = await download(page, /Download merged PDF/);
  expect(first.name).toMatch(named("a_merged", "pdf"));
  expect(second.name).toMatch(named("a_merged", "pdf"));
  expect(second.name).not.toBe(first.name);
});

test("/format-converter turns a JPG into a PNG", async ({ page }) => {
  await page.goto("/jpg-to-png");
  await choose(page, { name: "a.jpg", mimeType: "image/jpeg", buffer: await makePhoto() });
  await page.getByRole("button", { name: /^Convert to PNG/ }).click();
  const { bytes } = await download(page, /^Download PNG/);
  expect([...bytes.slice(1, 4)]).toEqual([...Buffer.from("PNG")]);
});
