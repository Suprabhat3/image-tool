/** Reads finished PDFs back with pdf.js, independently of the library that wrote them. */
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import sharp from "sharp";
import { OPS, getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";

export interface ReadPage {
  text: string;
  width: number;
  height: number;
  /** Where each picture lands on the displayed page, as fractions from the top-left. */
  images: { x: number; y: number; w: number; h: number; upright: boolean }[];
}

/** Darkest level (0 black – 255 white) in any JPEG picture in the PDF; 255 when all are blank. */
export async function darkestShade(bytes: Uint8Array): Promise<number> {
  const pdf = await PDFDocument.load(bytes);
  let darkest = 255;
  for (const [, obj] of pdf.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream) || obj.dict.get(PDFName.of("Subtype")) !== PDFName.of("Image")) continue;
    if (!String(obj.dict.get(PDFName.of("Filter"))).includes("DCTDecode")) continue;
    const { channels } = await sharp(obj.contents).greyscale().stats();
    darkest = Math.min(darkest, channels[0].min);
  }
  return darkest;
}

type Matrix = [number, number, number, number, number, number];
const times = (m: Matrix, n: Matrix): Matrix => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];

export async function readPdf(bytes: Uint8Array, password?: string): Promise<ReadPage[]> {
  const task = getDocument({ data: new Uint8Array(bytes), password, verbosity: 0 });
  const pdf = await task.promise;
  const out: ReadPage[] = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const view = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    const ops = await page.getOperatorList();

    const images: ReadPage["images"] = [];
    let ctm = view.transform as Matrix;
    const stack: Matrix[] = [];
    ops.fnArray.forEach((fn, i) => {
      if (fn === OPS.save) stack.push(ctm);
      else if (fn === OPS.restore) ctm = stack.pop() ?? ctm;
      else if (fn === OPS.transform) ctm = times(ctm, Array.from(ops.argsArray[i] as Iterable<number>) as Matrix);
      else if (fn === OPS.paintImageXObject) {
        // An image fills the unit square: (0,0) is its bottom-left, (1,1) its top-right.
        const [a, b, c, d, e, f] = ctm;
        const xs = [e, e + a + c];
        const ys = [f, f + b + d];
        images.push({
          x: Math.min(...xs) / view.width,
          y: Math.min(...ys) / view.height,
          w: Math.abs(a + c) / view.width,
          h: Math.abs(b + d) / view.height,
          upright: a > 0 && d < 0 && Math.abs(b) < 1e-6 && Math.abs(c) < 1e-6,
        });
      }
    });
    out.push({
      text: content.items.map((item) => ("str" in item ? item.str : "")).join(" "),
      width: view.width,
      height: view.height,
      images,
    });
  }
  await task.destroy();
  return out;
}
