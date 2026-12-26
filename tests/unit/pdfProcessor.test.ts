import { expect, it } from "vitest";
import {
  addPageNumbersAndHeaders,
  arrangePdfPages,
  extractPages,
  inspectPdf,
  mergePdfs,
  splitPdf,
} from "@/utils/pdfProcessor";
import { asFile, makePdf } from "../fixtures";
import { readPdf } from "../readPdf";

const read = async (f: File) => readPdf(new Uint8Array(await f.arrayBuffer()));
const texts = async (f: File) => (await read(f)).map((p) => p.text);
const threePages = async () => asFile(await makePdf([{}, {}, {}]), "doc.pdf");

it("merges files in order", async () => {
  const wide = asFile(await makePdf([{ width: 900 }]), "wide.pdf");
  const merged = await read(await mergePdfs([wide, await threePages()]));
  expect(merged.map((p) => p.width)).toEqual([900, 595, 595, 595]);
});

it("splits into single pages and into ranges", async () => {
  const file = await threePages();
  const singles = await splitPdf(file, "each");
  expect(await Promise.all(singles.map(texts))).toEqual([["Page 1"], ["Page 2"], ["Page 3"]]);
  const [range] = await splitPdf(file, "ranges", [{ start: 2, end: 3 }]);
  expect(await texts(range)).toEqual(["Page 2", "Page 3"]);
  await expect(splitPdf(file, "ranges", [{ start: 2, end: 9 }])).rejects.toThrow(/Invalid range/);
});

it("extracts pages in the order given", async () => {
  expect(await texts(await extractPages(await threePages(), [2, 0]))).toEqual(["Page 3", "Page 1"]);
});

it("reorders, drops and turns pages, adding to the turn they already have", async () => {
  const file = asFile(await makePdf([{}, { rotate: 90 }]), "doc.pdf");
  const pages = await read(await arrangePdfPages(file, [{ index: 1, turn: 90 }, { index: 0, turn: 90 }]));
  expect(pages.map((p) => p.text)).toEqual(["Page 2", "Page 1"]);
  // 90 + 90 = upside down (still portrait); 0 + 90 = landscape.
  expect(pages.map((p) => p.width)).toEqual([595, 842]);
});

it("numbers pages and can skip the cover", async () => {
  const out = await addPageNumbersAndHeaders(await threePages(), { startNumber: 5, skipFirstPage: true, headerText: "Report" });
  const [cover, second, third] = await texts(out);
  expect(cover).toBe("Page 1");
  expect(second).toMatch(/Report.*5/);
  expect(third).toMatch(/Report.*6/);
});

it("says why a file can't be opened", async () => {
  expect(await inspectPdf(await threePages())).toEqual({ pages: 3 });
  expect((await inspectPdf(asFile(new Uint8Array([1, 2, 3]), "x.pdf"))).problem).toBe("unreadable");
});
