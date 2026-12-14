import mammoth from 'mammoth';
import { PDFDocument, PDFArray, PDFDict, PDFName, PDFNumber, PDFRawStream, StandardFonts, rgb, degrees } from 'pdf-lib';
import { convertHtmlToPdf, applyDefaultContentStyles } from './htmlToPdf';
import { buildImagesPdf, canvasToBlob, decodeImage, drawToCanvas, makeThumbnail, type ImagesPdfOptions } from './imagesToPdf';

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

export type PageSize = 'a4' | 'letter' | 'a3' | 'a5';
export type PageOrientation = 'portrait' | 'landscape';

export interface PDFOptions {
  pageSize: PageSize;
  orientation: PageOrientation;
  margin: number; // in mm
}

export interface ImageForPDF {
  file: File;
  width: number;
  height: number;
  /** Small preview (not the full image). */
  dataUrl?: string;
}

/**
 * Prepare images for the image-to-PDF tools: upright size plus a small
 * preview. The original file is kept; the PDF is built from it later at the
 * size each image is actually printed (see utils/imagesToPdf.ts).
 */
export const prepareImagesForPDF = async (files: File[]): Promise<ImageForPDF[]> => {
  return Promise.all(
    files.map(async (file) => {
      const thumb = await makeThumbnail(file);
      return { file, width: thumb.width, height: thumb.height, dataUrl: thumb.dataUrl };
    })
  );
};

/** One image per page (or a grid), sized to stay small. See buildImagesPdf. */
export const createImagesPdf = (
  images: ImageForPDF[],
  options: ImagesPdfOptions,
  filename?: string,
  onProgress?: (done: number, total: number) => void
): Promise<File> => buildImagesPdf(images, options, filename, onProgress);

export async function mergePdfs(files: File[]): Promise<File> {
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await PDFDocument.load(arrayBuffer);
    const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
    copiedPages.forEach((page) => mergedPdf.addPage(page));
  }

  const pdfBytes = await mergedPdf.save();
  return new File([pdfBytes as BlobPart], 'merged_document.pdf', { type: 'application/pdf' });
}

export function isDocxFile(file: File): boolean {
  const name = file.name.toLowerCase();
  return name.endsWith('.docx') || file.type === DOCX_MIME;
}

function applyDocxContentStyles(container: HTMLElement): void {
  applyDefaultContentStyles(container);
  container.style.fontFamily = "'Times New Roman', Times, serif";
  container.style.fontSize = '12pt';
}

/**
 * Convert a Word document (.docx) to PDF in the browser
 */
export async function convertDocxToPdf(
  file: File,
  options: PDFOptions = { pageSize: 'a4', orientation: 'portrait', margin: 10 }
): Promise<File> {
  if (!isDocxFile(file)) {
    throw new Error('Please upload a valid .docx Word document.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const { value: html, messages } = await mammoth.convertToHtml(
    { arrayBuffer },
    {
      convertImage: mammoth.images.imgElement((image) =>
        image.read('base64').then((imageBuffer) => ({
          src: `data:${image.contentType};base64,${imageBuffer}`,
        }))
      ),
    }
  );

  if (messages.length > 0) {
    console.warn('DOCX conversion warnings:', messages);
  }

  if (!html.replace(/<[^>]+>/g, '').trim()) {
    throw new Error('Could not extract readable content from this document.');
  }

  const pdfName = file.name.replace(/\.[^/.]+$/, '') + '.pdf';
  return convertHtmlToPdf(html, options, pdfName, applyDocxContentStyles);
}

export type PageNumberPosition =
  | 'bottom-center'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-center'
  | 'top-left'
  | 'top-right';

export interface PageNumberOptions {
  position?: PageNumberPosition;
  headerText?: string;
  footerText?: string;
  startNumber?: number;
  fontSize?: number;
  /** Leave the first page (a cover) unnumbered; numbering starts on page 2. */
  skipFirstPage?: boolean;
}

export interface SplitRange {
  start: number;
  end: number;
}

export async function getPdfPageCount(file: File): Promise<number> {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  return pdf.getPageCount();
}

export async function splitPdf(file: File, mode: 'each' | 'ranges', ranges?: SplitRange[]): Promise<File[]> {
  const arrayBuffer = await file.arrayBuffer();
  const src = await PDFDocument.load(arrayBuffer);
  const pageCount = src.getPageCount();
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  const results: File[] = [];

  if (mode === 'each') {
    for (let i = 0; i < pageCount; i++) {
      const newPdf = await PDFDocument.create();
      const [page] = await newPdf.copyPages(src, [i]);
      newPdf.addPage(page);
      const bytes = await newPdf.save();
      results.push(
        new File([bytes as BlobPart], `${baseName}_page_${i + 1}.pdf`, { type: 'application/pdf' })
      );
    }
    return results;
  }

  if (!ranges?.length) {
    throw new Error('Please specify at least one page range.');
  }

  ranges.forEach((range) => {
    if (range.start < 1 || range.end > pageCount || range.start > range.end) {
      throw new Error(`Invalid range ${range.start}-${range.end}. PDF has ${pageCount} pages.`);
    }
  });

  for (let r = 0; r < ranges.length; r++) {
    const { start, end } = ranges[r];
    const indices = Array.from({ length: end - start + 1 }, (_, i) => start - 1 + i);
    const newPdf = await PDFDocument.create();
    const pages = await newPdf.copyPages(src, indices);
    pages.forEach((page) => newPdf.addPage(page));
    const bytes = await newPdf.save();
    results.push(
      new File(
        [bytes as BlobPart],
        `${baseName}_pages_${start}-${end}.pdf`,
        { type: 'application/pdf' }
      )
    );
  }

  return results;
}

export async function rotateReorderPdf(
  file: File,
  order: number[],
  rotations: Record<number, 90 | 180 | 270> = {}
): Promise<File> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const pageCount = src.getPageCount();

  if (order.length !== pageCount) {
    throw new Error(`Order must include all ${pageCount} pages.`);
  }

  const dst = await PDFDocument.create();
  const pages = await dst.copyPages(src, order);

  pages.forEach((page, i) => {
    const origIdx = order[i];
    const rot = rotations[origIdx];
    if (rot) {
      page.setRotation(degrees(rot));
    }
    dst.addPage(page);
  });

  const bytes = await dst.save();
  const newName = file.name.replace(/\.[^/.]+$/, '') + '_edited.pdf';
  return new File([bytes as BlobPart], newName, { type: 'application/pdf' });
}

export async function addPageNumbersAndHeaders(
  file: File,
  options: PageNumberOptions = {}
): Promise<File> {
  const {
    position = 'bottom-center',
    headerText = '',
    footerText = '',
    startNumber = 1,
    fontSize = 10,
    skipFirstPage = false,
  } = options;

  const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const pages = pdfDoc.getPages();

  pages.forEach((page, i) => {
    if (skipFirstPage && i === 0) return;
    const { width, height } = page.getSize();
    const pageNum = String(startNumber + i - (skipFirstPage ? 1 : 0));
    const margin = 30;
    const textWidth = font.widthOfTextAtSize(pageNum, fontSize);

    if (headerText) {
      const hw = font.widthOfTextAtSize(headerText, fontSize);
      page.drawText(headerText, {
        x: width / 2 - hw / 2,
        y: height - margin,
        size: fontSize,
        font,
        color: rgb(0.2, 0.2, 0.2),
      });
    }

    let x = width / 2 - textWidth / 2;
    let y = margin;

    if (position.includes('bottom')) y = margin;
    if (position.includes('top')) y = height - margin - fontSize * 2;
    if (position.includes('left')) x = margin;
    if (position.includes('right')) x = width - margin - textWidth;
    if (position.includes('center')) x = width / 2 - textWidth / 2;

    page.drawText(pageNum, { x, y, size: fontSize, font, color: rgb(0.3, 0.3, 0.3) });

    if (footerText) {
      const fw = font.widthOfTextAtSize(footerText, fontSize - 1);
      page.drawText(footerText, {
        x: width / 2 - fw / 2,
        y: margin + fontSize + 6,
        size: fontSize - 1,
        font,
        color: rgb(0.4, 0.4, 0.4),
      });
    }
  });

  const bytes = await pdfDoc.save();
  const newName = file.name.replace(/\.[^/.]+$/, '') + '_numbered.pdf';
  return new File([bytes as BlobPart], newName, { type: 'application/pdf' });
}

/** Inflate a zlib (FlateDecode) compressed byte stream in the browser. */
async function inflate(bytes: Uint8Array): Promise<Uint8Array> {
  const stream = new Blob([bytes as unknown as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function filterNamesOf(dict: PDFDict): string[] | null {
  const filter = dict.get(PDFName.of('Filter'));
  if (filter instanceof PDFName) return [filter.decodeText()];
  if (filter instanceof PDFArray) return filter.asArray().map((f) => (f instanceof PDFName ? f.decodeText() : ''));
  return filter === undefined ? [] : null;
}

/** Colour components of an image's colour space, or null if we shouldn't touch it (CMYK, indexed, Lab…). */
function colorComponents(doc: PDFDocument, dict: PDFDict): 1 | 3 | null {
  const cs = doc.context.lookup(dict.get(PDFName.of('ColorSpace')));
  if (cs instanceof PDFName) {
    const name = cs.decodeText();
    return name === 'DeviceRGB' ? 3 : name === 'DeviceGray' ? 1 : null;
  }
  if (cs instanceof PDFArray && cs.size() >= 2) {
    const kind = cs.lookup(0);
    if (!(kind instanceof PDFName) || kind.decodeText() !== 'ICCBased') return null;
    const profile = cs.lookup(1);
    const dictOf = profile instanceof PDFRawStream ? profile.dict : null;
    const n = dictOf?.lookup(PDFName.of('N'));
    const value = n instanceof PDFNumber ? n.asNumber() : 0;
    return value === 3 ? 3 : value === 1 ? 1 : null;
  }
  return null;
}

/** Undo PNG row predictors (Predictor 10–15) on 8-bit samples. */
function unpredictPng(data: Uint8Array, columns: number, colors: number): Uint8Array | null {
  const rowLen = columns * colors;
  const stride = rowLen + 1;
  if (data.length % stride !== 0) return null;
  const rows = data.length / stride;
  const out = new Uint8Array(rows * rowLen);
  for (let y = 0; y < rows; y++) {
    const type = data[y * stride];
    const src = y * stride + 1;
    const dst = y * rowLen;
    for (let x = 0; x < rowLen; x++) {
      const raw = data[src + x];
      const left = x >= colors ? out[dst + x - colors] : 0;
      const up = y > 0 ? out[dst - rowLen + x] : 0;
      const upLeft = y > 0 && x >= colors ? out[dst - rowLen + x - colors] : 0;
      let v: number;
      switch (type) {
        case 0: v = raw; break;
        case 1: v = raw + left; break;
        case 2: v = raw + up; break;
        case 3: v = raw + ((left + up) >> 1); break;
        case 4: {
          const p = left + up - upLeft;
          const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upLeft);
          v = raw + (pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft);
          break;
        }
        default: return null;
      }
      out[dst + x] = v & 0xff;
    }
  }
  return out;
}

/** Longest side (px) an embedded image is allowed to keep, by quality. */
export function maxImageSideFor(quality: number): number {
  if (quality <= 35) return 1400; // ~120 dpi on a full A4 page
  if (quality <= 65) return 2000; // ~170 dpi
  return 2800; // ~240 dpi
}

const intOf = (dict: PDFDict, key: string): number => {
  const v = dict.lookup(PDFName.of(key));
  return v instanceof PDFNumber ? v.asNumber() : 0;
};

/**
 * Make a PDF smaller by re-saving its photos and scanned pages: each image is
 * scaled down to a sensible resolution for the chosen quality and saved as
 * JPEG. Text, fonts and drawings are untouched. Images are only replaced
 * when the new version is actually smaller.
 */
export async function compressPdf(
  file: File,
  quality: number,
  onProgress?: (done: number, total: number) => void,
  options: { maxSide?: number } = {}
): Promise<File> {
  const pdfDoc = await PDFDocument.load(await file.arrayBuffer());
  const maxSide = options.maxSide ?? maxImageSideFor(quality);
  const jpegQuality = Math.min(0.95, Math.max(0.1, quality / 100));

  const images = pdfDoc.context
    .enumerateIndirectObjects()
    .filter(
      ([, obj]) => obj instanceof PDFRawStream && obj.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')
    ) as [unknown, PDFRawStream][];
  const total = images.length;
  onProgress?.(0, total);

  for (let i = 0; i < images.length; i++) {
    onProgress?.(i, total);
    const stream = images[i][1];
    const dict = stream.dict;
    try {
      if (dict.get(PDFName.of('ImageMask')) || dict.get(PDFName.of('Decode')) || dict.get(PDFName.of('Mask'))) continue;
      const width = intOf(dict, 'Width');
      const height = intOf(dict, 'Height');
      if (width < 48 || height < 48 || stream.contents.length < 12 * 1024) continue;
      const comps = colorComponents(pdfDoc, dict);
      if (!comps) continue;
      const filters = filterNamesOf(dict);
      if (!filters) continue;

      let canvas: HTMLCanvasElement;
      if (filters.at(-1) === 'DCTDecode' && filters.slice(0, -1).every((f) => f === 'FlateDecode')) {
        // JPEG photo (possibly wrapped in Flate).
        let bytes: Uint8Array = stream.contents;
        for (let k = 0; k < filters.length - 1; k++) bytes = await inflate(bytes);
        const decoded = await decodeImage(new Blob([bytes as BlobPart], { type: 'image/jpeg' }));
        try {
          const s = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
          canvas = drawToCanvas(decoded.image, Math.max(1, Math.round(decoded.width * s)), Math.max(1, Math.round(decoded.height * s)));
        } finally {
          decoded.release();
        }
      } else if (filters.length === 1 && filters[0] === 'FlateDecode' && intOf(dict, 'BitsPerComponent') === 8) {
        // Lossless raster (PNG-like), common in scans and screenshots.
        let raw = await inflate(stream.contents);
        const parms = pdfDoc.context.lookup(dict.get(PDFName.of('DecodeParms')));
        if (parms instanceof PDFDict) {
          const predictor = intOf(parms, 'Predictor');
          if (predictor >= 10) {
            const colors = intOf(parms, 'Colors') || 1;
            const columns = intOf(parms, 'Columns') || 1;
            if (colors !== comps || columns !== width) continue;
            const un = unpredictPng(raw, columns, colors);
            if (!un) continue;
            raw = un;
          } else if (predictor > 1) continue;
        }
        if (raw.length < width * height * comps) continue;
        const full = document.createElement('canvas');
        full.width = width;
        full.height = height;
        const fctx = full.getContext('2d');
        if (!fctx) continue;
        const data = fctx.createImageData(width, height);
        const px = data.data;
        for (let p = 0, q = 0; p < width * height; p++, q += comps) {
          const o = p * 4;
          if (comps === 3) {
            px[o] = raw[q]; px[o + 1] = raw[q + 1]; px[o + 2] = raw[q + 2];
          } else {
            px[o] = px[o + 1] = px[o + 2] = raw[q];
          }
          px[o + 3] = 255;
        }
        fctx.putImageData(data, 0, 0);
        const s = Math.min(1, maxSide / Math.max(width, height));
        canvas = drawToCanvas(full, Math.max(1, Math.round(width * s)), Math.max(1, Math.round(height * s)));
        full.width = full.height = 0;
      } else {
        continue;
      }

      const blob = await canvasToBlob(canvas, 'image/jpeg', jpegQuality);
      const newW = canvas.width;
      const newH = canvas.height;
      canvas.width = canvas.height = 0;
      const next = new Uint8Array(await blob.arrayBuffer());
      if (next.length >= stream.contents.length * 0.95) continue;

      (stream as unknown as { contents: Uint8Array }).contents = next;
      dict.set(PDFName.of('Length'), pdfDoc.context.obj(next.length));
      dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
      dict.set(PDFName.of('Width'), pdfDoc.context.obj(newW));
      dict.set(PDFName.of('Height'), pdfDoc.context.obj(newH));
      dict.set(PDFName.of('BitsPerComponent'), pdfDoc.context.obj(8));
      // The browser always writes colour JPEGs.
      dict.set(PDFName.of('ColorSpace'), PDFName.of('DeviceRGB'));
      dict.delete(PDFName.of('DecodeParms'));
    } catch (error) {
      console.warn('Skipped an image that could not be recompressed:', error);
    }
  }

  onProgress?.(total, total);
  const pdfBytes = await pdfDoc.save({ useObjectStreams: true });
  const newName = file.name.replace(/\.[^/.]+$/, '') + '_compressed.pdf';
  return new File([pdfBytes as BlobPart], newName, { type: 'application/pdf' });
}

/* ------------------------------------------------------------------ */
/* Small read-only helpers for the PDF tool UIs                        */
/* ------------------------------------------------------------------ */

export interface PdfInspection {
  pages: number;
  /** Why the file can't be used, if it can't. */
  problem?: 'encrypted' | 'unreadable';
}

/** Page count plus a plain reason when the PDF can't be opened. Never throws. */
export async function inspectPdf(file: File): Promise<PdfInspection> {
  try {
    const pdf = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    return { pages: pdf.getPageCount() };
  } catch (error) {
    const message = error instanceof Error ? `${error.name} ${error.message}` : String(error);
    return { pages: 0, problem: /encrypt/i.test(message) ? 'encrypted' : 'unreadable' };
  }
}

/**
 * How many embedded images compressPdf can actually shrink (JPEG photos and
 * scans), out of all images in the file. Lets the UI say up front when a PDF
 * has nothing to compress.
 */
export async function countCompressibleImages(file: File): Promise<{ jpeg: number; images: number }> {
  const pdfDoc = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
  let jpeg = 0;
  let images = 0;
  for (const [, obj] of pdfDoc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    if (obj.dict.get(PDFName.of('Subtype')) !== PDFName.of('Image')) continue;
    images++;
    const d = obj.dict;
    if (d.get(PDFName.of('ImageMask')) || d.get(PDFName.of('Decode')) || d.get(PDFName.of('Mask'))) continue;
    if (intOf(d, 'Width') < 48 || intOf(d, 'Height') < 48 || obj.contents.length < 12 * 1024) continue;
    if (!colorComponents(pdfDoc, d)) continue;
    const names = filterNamesOf(d);
    if (!names) continue;
    const isJpeg = names.at(-1) === 'DCTDecode' && names.slice(0, -1).every((f) => f === 'FlateDecode');
    const isRaster = names.length === 1 && names[0] === 'FlateDecode' && intOf(d, 'BitsPerComponent') === 8;
    if (isJpeg || isRaster) jpeg++;
  }
  return { jpeg, images };
}

/** Copy the given pages (0-based, in the order given) into one new PDF. */
export async function extractPages(file: File, indices: number[], filename?: string): Promise<File> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const dst = await PDFDocument.create();
  const pages = await dst.copyPages(src, indices);
  pages.forEach((page) => dst.addPage(page));
  const bytes = await dst.save();
  const baseName = file.name.replace(/\.[^/.]+$/, '');
  return new File([bytes as BlobPart], filename ?? `${baseName}_pages.pdf`, { type: 'application/pdf' });
}

/** Several new PDFs from one source, loading the source only once. */
export async function extractPageGroups(
  file: File,
  groups: { indices: number[]; filename: string }[]
): Promise<File[]> {
  const src = await PDFDocument.load(await file.arrayBuffer());
  const out: File[] = [];
  for (const group of groups) {
    const dst = await PDFDocument.create();
    const pages = await dst.copyPages(src, group.indices);
    pages.forEach((page) => dst.addPage(page));
    const bytes = await dst.save();
    out.push(new File([bytes as BlobPart], group.filename, { type: 'application/pdf' }));
  }
  return out;
}

/**
 * Build a PDF from a page plan: any subset of pages, in any order, each
 * turned by a quarter-turn amount *added* to the rotation it already has,
 * so the result matches what the page thumbnails show.
 */
export async function arrangePdfPages(
  file: File,
  plan: { index: number; turn: 0 | 90 | 180 | 270 }[]
): Promise<File> {
  if (plan.length === 0) throw new Error('Keep at least one page.');
  const src = await PDFDocument.load(await file.arrayBuffer());
  const dst = await PDFDocument.create();
  const pages = await dst.copyPages(src, plan.map((p) => p.index));
  pages.forEach((page, i) => {
    const turn = plan[i].turn;
    if (turn) page.setRotation(degrees((page.getRotation().angle + turn) % 360));
    dst.addPage(page);
  });
  const bytes = await dst.save();
  const newName = file.name.replace(/\.[^/.]+$/, '') + '_edited.pdf';
  return new File([bytes as BlobPart], newName, { type: 'application/pdf' });
}
