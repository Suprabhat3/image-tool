import { PDFDocument, PDFName } from "pdf-lib";
import sharp from "sharp";
import { beforeAll, describe, expect, it } from "vitest";
import { boxHeight, clampBox, inspectForSigning, signPdf } from "@/utils/signPdf";
import { asFile, makePdf, type PageSpec } from "../fixtures";
import { readPdf } from "../readPdf";

let png = "";
beforeAll(async () => {
  const bytes = await sharp({ create: { width: 300, height: 100, channels: 4, background: "#00f8" } }).png().toBuffer();
  png = `data:image/png;base64,${bytes.toString("base64")}`;
});

const bytesOf = async (f: File) => new Uint8Array(await f.arrayBuffer());

describe("signPdf", () => {
  const cases: [string, PageSpec][] = [
    ["upright", {}],
    ["turned 90°", { rotate: 90 }],
    ["turned 180°", { rotate: 180 }],
    ["turned 270°", { rotate: 270 }],
    ["turned -90°", { rotate: -90 }],
    ["cropped", { crop: [50, 80, 400, 500] }],
    ["cropped and turned 90°", { crop: [50, 80, 400, 500], rotate: 90 }],
    ["cropped and turned 270°", { crop: [50, 80, 400, 500], rotate: 270 }],
    ["cropped beyond the paper", { crop: [-20, -20, 900, 900], rotate: 180 }],
  ];

  it.each(cases)("puts the mark where it was placed on a page that is %s", async (_, spec) => {
    const file = asFile(await makePdf([spec]), "lease.pdf");
    const { sizes } = await inspectForSigning(file);
    const out = await signPdf(file, [{ page: 0, x: 0.1, y: 0.7, w: 0.25, png, aspect: 3 }]);
    const [page] = await readPdf(await bytesOf(out));

    // The size used to lay out the editor is the size a viewer shows.
    expect(sizes[0].width).toBeCloseTo(page.width, 3);
    expect(sizes[0].height).toBeCloseTo(page.height, 3);

    expect(page.images).toHaveLength(1);
    const [image] = page.images;
    expect(image.upright).toBe(true);
    expect(image.x).toBeCloseTo(0.1, 4);
    expect(image.y).toBeCloseTo(0.7, 4);
    expect(image.w).toBeCloseTo(0.25, 4);
    expect(image.h).toBeCloseTo(boxHeight(0.25, 3, sizes[0]), 4);
  });

  it("marks only the chosen pages, keeps the text, and stores a repeated picture once", async () => {
    const file = asFile(await makePdf([{}, {}, {}]), "lease.pdf");
    const out = await signPdf(file, [0, 2].map((page) => ({ page, x: 0.5, y: 0.5, w: 0.2, png, aspect: 3 })));
    expect(out.name).toBe("lease_signed.pdf");
    const pages = await readPdf(await bytesOf(out));
    expect(pages.map((p) => p.images.length)).toEqual([1, 0, 1]);
    expect(pages.map((p) => p.text)).toEqual(["Page 1", "Page 2", "Page 3"]);

    const doc = await PDFDocument.load(await out.arrayBuffer());
    const names = doc.getPages().flatMap((p) => p.node.Resources()?.lookup(PDFName.of("XObject"))?.toString() ?? []);
    const refs = names.join(" ").match(/\d+ \d+ R/g);
    expect(new Set(refs).size).toBe(1);
  });

  it("is not thrown off by a page that leaves its drawing scaled", async () => {
    const pdf = await PDFDocument.load(await makePdf([{}]));
    const page = pdf.getPage(0);
    const stream = pdf.context.register(pdf.context.stream("0.5 0 0 0.5 100 100 cm"));
    page.node.set(PDFName.of("Contents"), stream);
    const out = await signPdf(asFile(await pdf.save(), "odd.pdf"), [{ page: 0, x: 0.1, y: 0.7, w: 0.25, png, aspect: 3 }]);
    const [read] = await readPdf(await bytesOf(out));
    expect(read.images[0].x).toBeCloseTo(0.1, 4);
    expect(read.images[0].w).toBeCloseTo(0.25, 4);
  });
});

describe("inspectForSigning", () => {
  it("explains a file it can't open", async () => {
    const info = await inspectForSigning(asFile(new TextEncoder().encode("not a pdf"), "x.pdf"));
    expect(info.problem).toBe("unreadable");
  });

  it("notices an existing digital signature", async () => {
    const plain = await makePdf([{}]);
    expect((await inspectForSigning(asFile(plain, "a.pdf"))).digitallySigned).toBe(false);
    const pdf = await PDFDocument.load(plain);
    pdf.catalog.set(PDFName.of("AcroForm"), pdf.context.obj({ Fields: [], SigFlags: 3 }));
    expect((await inspectForSigning(asFile(await pdf.save(), "b.pdf"))).digitallySigned).toBe(true);
  });
});

describe("clampBox", () => {
  const page = { width: 600, height: 800 };
  it("keeps marks on the page", () => {
    expect(clampBox({ x: -1, y: -1, w: 0.2 }, 3, page)).toEqual({ x: 0, y: 0, w: 0.2 });
    const far = clampBox({ x: 5, y: 5, w: 0.2 }, 3, page);
    expect(far.x + far.w).toBeCloseTo(1);
    expect(far.y + boxHeight(far.w, 3, page)).toBeCloseTo(1);
  });
  it("limits tall marks by the page height", () => {
    const tall = clampBox({ x: 0, y: 0, w: 1 }, 0.25, page);
    expect(boxHeight(tall.w, 0.25, page)).toBeLessThanOrEqual(1 + 1e-9);
  });
});
