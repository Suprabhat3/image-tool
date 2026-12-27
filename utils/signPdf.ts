import { outputName } from './fileNames';
import { PDFDict, PDFDocument, PDFName, PDFNumber, degrees, type PDFImage, type PDFPage } from 'pdf-lib';
import { problemFrom, type PdfInspection } from './pdfProcessor';

/**
 * Signing a PDF: placing pictures of a signature, a date or a line of text on
 * its pages. These are visible marks, not certificate-based digital signatures.
 *
 * Positions are fractions of the page *as the visitor sees it* (after the
 * page's own rotation and crop), measured from its top-left corner. That
 * keeps the editor independent of zoom and of PDF's own coordinates.
 */

export interface PageSize {
  /** Displayed size in points. */
  width: number;
  height: number;
}

export interface Box {
  /** Left and top edges, 0–1 of the page's width and height. */
  x: number;
  y: number;
  /** Width, 0–1 of the page's width. Height follows from the picture's shape. */
  w: number;
}

export interface Placement extends Box {
  /** 0-based page. */
  page: number;
  /** PNG as a data URL. */
  png: string;
  /** Width ÷ height of the picture. */
  aspect: number;
}

/** Narrowest a mark may get, as a fraction of the page width. */
export const MIN_WIDTH = 0.03;

/** Height of a box as a fraction of the page height. */
export function boxHeight(w: number, aspect: number, page: PageSize): number {
  return (w * page.width) / aspect / page.height;
}

/** The closest box that lies fully on the page and is neither tiny nor oversized. */
export function clampBox(box: Box, aspect: number, page: PageSize): Box {
  const widest = Math.min(1, (page.height * aspect) / page.width);
  const w = Math.min(widest, Math.max(Math.min(MIN_WIDTH, widest), box.w));
  const h = boxHeight(w, aspect, page);
  return {
    w,
    x: Math.min(1 - w, Math.max(0, box.x)),
    y: Math.min(Math.max(0, 1 - h), Math.max(0, box.y)),
  };
}

/* ------------------------------------------------------------------ */
/* Page geometry                                                       */
/* ------------------------------------------------------------------ */

/** The visible part of a page in PDF coordinates, and how far it is turned (clockwise). */
function pageFrame(page: PDFPage) {
  const media = page.getMediaBox();
  const crop = page.getCropBox();
  const left = Math.max(media.x, crop.x);
  const bottom = Math.max(media.y, crop.y);
  const right = Math.min(media.x + media.width, crop.x + crop.width);
  const top = Math.min(media.y + media.height, crop.y + crop.height);
  // A crop box entirely outside the page is invalid; viewers ignore it.
  const box =
    right > left && top > bottom
      ? { x: left, y: bottom, width: right - left, height: top - bottom }
      : media;
  const turn = (((Math.round(page.getRotation().angle / 90) * 90) % 360) + 360) % 360;
  return { ...box, turn };
}

function displayedSize(page: PDFPage): PageSize {
  const { width, height, turn } = pageFrame(page);
  return turn % 180 === 0 ? { width, height } : { width: height, height: width };
}

export interface SignInspection extends PdfInspection {
  /** Displayed size of every page. */
  sizes: PageSize[];
  /** The PDF already carries a certificate-based signature, which any change invalidates. */
  digitallySigned: boolean;
}

/** Everything the signing screen needs up front. Never throws. */
export async function inspectForSigning(file: File): Promise<SignInspection> {
  try {
    const pdf = await PDFDocument.load(await file.arrayBuffer(), { updateMetadata: false });
    const sizes = pdf.getPages().map(displayedSize);
    return { pages: sizes.length, sizes, digitallySigned: hasDigitalSignature(pdf) };
  } catch (error) {
    return { pages: 0, sizes: [], digitallySigned: false, problem: problemFrom(error) };
  }
}

function hasDigitalSignature(pdf: PDFDocument): boolean {
  try {
    const form = pdf.catalog.lookup(PDFName.of('AcroForm'));
    if (!(form instanceof PDFDict)) return false;
    const flags = form.lookup(PDFName.of('SigFlags'));
    return flags instanceof PDFNumber && (flags.asNumber() & 1) === 1;
  } catch {
    return false;
  }
}

/* ------------------------------------------------------------------ */
/* Writing the marks                                                   */
/* ------------------------------------------------------------------ */

/** A copy of the PDF with every mark drawn where it was placed. */
export async function signPdf(file: File, placements: Placement[]): Promise<File> {
  const pdf = await PDFDocument.load(await file.arrayBuffer());
  const pages = pdf.getPages();
  // One embedded picture per distinct mark, however many pages it is on.
  const embedded = new Map<string, PDFImage>();

  for (const mark of placements) {
    const page = pages[mark.page];
    if (!page) throw new Error(`Page ${mark.page + 1} doesn’t exist.`);
    let image = embedded.get(mark.png);
    if (!image) {
      image = await pdf.embedPng(mark.png);
      embedded.set(mark.png, image);
    }

    const frame = pageFrame(page);
    const shown = displayedSize(page);
    const width = mark.w * shown.width;
    const height = width / mark.aspect;
    // Bottom-left corner of the picture, in points from the displayed top-left.
    const u = mark.x * shown.width;
    const v = mark.y * shown.height + height;

    // The same corner in the page's own, unrotated coordinates.
    const [dx, dy] =
      frame.turn === 90
        ? [v, u]
        : frame.turn === 180
          ? [frame.width - u, v]
          : frame.turn === 270
            ? [frame.width - v, frame.height - u]
            : [u, frame.height - v];

    page.drawImage(image, {
      x: frame.x + dx,
      y: frame.y + dy,
      width,
      height,
      // Counter-turn, so the mark is upright on a rotated page.
      rotate: degrees(frame.turn),
    });
  }

  const bytes = await pdf.save();
  const name = outputName(file.name, 'signed', 'pdf');
  return new File([bytes as BlobPart], name, { type: 'application/pdf' });
}
