import jsPDF from 'jspdf';
import mammoth from 'mammoth';
import { PDFDocument, PDFArray, PDFName, PDFRawStream, StandardFonts, rgb, degrees } from 'pdf-lib';
import { compressImage } from './imageProcessor';
import { convertHtmlToPdf, applyDefaultContentStyles } from './htmlToPdf';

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
  dataUrl?: string;
}

// Page dimensions in mm (width, height)
const PAGE_DIMENSIONS: Record<PageSize, { width: number; height: number }> = {
  a4: { width: 210, height: 297 },
  a3: { width: 297, height: 420 },
  a5: { width: 148, height: 210 },
  letter: { width: 215.9, height: 279.4 },
};

/**
 * Convert image file to base64 data URL
 */
export const fileToDataUrl = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === 'string') {
        resolve(result);
      } else {
        reject(new Error('Failed to read file'));
      }
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

/**
 * Get image dimensions from file
 */
export const getImageDimensions = (file: File): Promise<{ width: number; height: number }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        resolve({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = reject;
      img.src = e.target?.result as string;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
};

/**
 * Prepare images for PDF conversion (with data URLs and dimensions)
 */
export const prepareImagesForPDF = async (files: File[]): Promise<ImageForPDF[]> => {
  return Promise.all(
    files.map(async (file) => {
      // jsPDF only reliably decodes JPEG and PNG; re-encode anything else
      // (WEBP, GIF, AVIF, ...) to JPEG via canvas.
      if (file.type === 'image/jpeg' || file.type === 'image/png') {
        const dataUrl = await fileToDataUrl(file);
        const dimensions = await getImageDimensions(file);
        return { file, ...dimensions, dataUrl };
      }
      const sourceUrl = await fileToDataUrl(file);
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error(`Could not decode image: ${file.name}`));
        el.src = sourceUrl;
      });
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext('2d')!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0);
      return {
        file,
        width: img.naturalWidth,
        height: img.naturalHeight,
        dataUrl: canvas.toDataURL('image/jpeg', 0.92),
      };
    })
  );
};

/**
 * Calculate scaled dimensions to fit image on page
 */
export const calculateScaledDimensions = (
  imageWidth: number,
  imageHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } => {
  const aspectRatio = imageWidth / imageHeight;
  let scaledWidth = maxWidth;
  let scaledHeight = maxWidth / aspectRatio;

  if (scaledHeight > maxHeight) {
    scaledHeight = maxHeight;
    scaledWidth = maxHeight * aspectRatio;
  }

  return { width: scaledWidth, height: scaledHeight };
};

/**
 * Create PDF from images (one image per page)
 */
export const createPDFFromImages = async (
  images: ImageForPDF[],
  options: PDFOptions
): Promise<jsPDF> => {
  const { pageSize, orientation, margin } = options;
  const pageDims = PAGE_DIMENSIONS[pageSize];
  
  // Swap dimensions if landscape
  const pageWidth = orientation === 'landscape' ? pageDims.height : pageDims.width;
  const pageHeight = orientation === 'landscape' ? pageDims.width : pageDims.height;

  const pdf = new jsPDF({
    orientation: orientation === 'landscape' ? 'l' : 'p',
    unit: 'mm',
    format: pageSize.toUpperCase(),
  });

  const contentWidth = pageWidth - 2 * margin;
  const contentHeight = pageHeight - 2 * margin;

  for (let i = 0; i < images.length; i++) {
    const image = images[i];
    if (!image.dataUrl) continue;

    // Add new page after first image
    if (i > 0) {
      pdf.addPage();
    }

    // Calculate scaled dimensions
    const scaled = calculateScaledDimensions(
      image.width,
      image.height,
      contentWidth,
      contentHeight
    );

    // Center the image on the page
    const x = margin + (contentWidth - scaled.width) / 2;
    const y = margin + (contentHeight - scaled.height) / 2;

    // Add image to PDF
    pdf.addImage(
      image.dataUrl,
      image.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG',
      x,
      y,
      scaled.width,
      scaled.height
    );
  }

  return pdf;
};

/**
 * Create PDF with multiple images on a single page (organized in grid)
 */
export const createGridPDF = async (
  images: ImageForPDF[],
  options: PDFOptions,
  imagesPerRow: number = 2
): Promise<jsPDF> => {
  const { pageSize, orientation, margin } = options;
  const pageDims = PAGE_DIMENSIONS[pageSize];

  const pageWidth = orientation === 'landscape' ? pageDims.height : pageDims.width;
  const pageHeight = orientation === 'landscape' ? pageDims.width : pageDims.height;

  const pdf = new jsPDF({
    orientation: orientation === 'landscape' ? 'l' : 'p',
    unit: 'mm',
    format: pageSize.toUpperCase(),
  });

  const contentWidth = pageWidth - 2 * margin;
  const contentHeight = pageHeight - 2 * margin;

  const cellWidth = contentWidth / imagesPerRow;
  const padding = 2;

  let imagesOnPage = 0;
  // At least one row per page; size rows so the grid always fits the page.
  const rowsPerPage = Math.max(1, Math.floor(contentHeight / cellWidth));
  const cellHeight = Math.min(cellWidth, contentHeight / rowsPerPage);
  const imagesPerPage = imagesPerRow * rowsPerPage;

  for (let i = 0; i < images.length; i++) {
    const image = images[i];
    if (!image.dataUrl) continue;

    // Add new page if needed
    if (imagesOnPage > 0 && imagesOnPage % imagesPerPage === 0) {
      pdf.addPage();
      imagesOnPage = 0;
    }

    const row = Math.floor(imagesOnPage / imagesPerRow);
    const col = imagesOnPage % imagesPerRow;

    const maxImgWidth = cellWidth - 2 * padding;
    const maxImgHeight = cellHeight - 2 * padding;

    const scaled = calculateScaledDimensions(
      image.width,
      image.height,
      maxImgWidth,
      maxImgHeight
    );

    const x = margin + col * cellWidth + (cellWidth - scaled.width) / 2;
    const y = margin + row * cellHeight + (cellHeight - scaled.height) / 2;

    pdf.addImage(
      image.dataUrl,
      image.dataUrl.startsWith('data:image/png') ? 'PNG' : 'JPEG',
      x,
      y,
      scaled.width,
      scaled.height
    );

    imagesOnPage++;
  }

  return pdf;
};

/**
 * Download PDF file
 */
export const downloadPDF = (pdf: jsPDF, filename: string = 'images.pdf'): void => {
  pdf.save(filename);
};

export async function mergePdfs(files: File[]): Promise<File> {
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await PDFDocument.load(arrayBuffer);
    const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
    copiedPages.forEach((page) => mergedPdf.addPage(page));
  }

  const pdfBytes = await mergedPdf.save();
  return new File([pdfBytes as any], 'merged_document.pdf', { type: 'application/pdf' });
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

  ranges.forEach((range, idx) => {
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

export async function compressPdf(
  file: File,
  quality: number,
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  const arrayBuffer = await file.arrayBuffer();
  const pdfDoc = await PDFDocument.load(arrayBuffer);

  const enumerateImages = pdfDoc.context
    .enumerateIndirectObjects()
    .filter(
      ([, obj]) =>
        obj instanceof PDFRawStream && obj.dict.get(PDFName.of('Subtype')) === PDFName.of('Image')
    );
  const total = enumerateImages.length;
  let done = 0;
  onProgress?.(0, total);

  for (const [ref, pdfObject] of enumerateImages) {
    if (done > 0) onProgress?.(done, total);
    done++;
    if (!(pdfObject instanceof PDFRawStream)) continue;
    
    const dict = pdfObject.dict;

    const filter = dict.get(PDFName.of('Filter'));

    // The Filter entry may be a single name or an array of names
    // (e.g. [FlateDecode, DCTDecode]). We handle JPEG images (DCTDecode as
    // the final filter), inflating any preceding FlateDecode pass ourselves.
    let filterNames: string[];
    if (filter instanceof PDFName) {
      filterNames = [filter.decodeText()];
    } else if (filter instanceof PDFArray) {
      filterNames = filter.asArray().map((f) => (f instanceof PDFName ? f.decodeText() : ''));
    } else {
      continue;
    }

    if (filterNames[filterNames.length - 1] !== 'DCTDecode') continue;
    const preFilters = filterNames.slice(0, -1);
    if (!preFilters.every((f) => f === 'FlateDecode')) continue;

    try {
      let imageBytes: Uint8Array = pdfObject.contents;
      for (const _ of preFilters) {
        imageBytes = await inflate(imageBytes);
      }

      const blob = new Blob([imageBytes as any], { type: 'image/jpeg' });
      const imageFile = new File([blob], 'image.jpg', { type: 'image/jpeg' });

      const compressedImageFile = await compressImage(imageFile, quality, 'image/jpeg');
      const compressedBytes = new Uint8Array(await compressedImageFile.arrayBuffer());
      // Keep the original if recompression didn't actually shrink the image
      if (compressedBytes.length >= imageBytes.length) continue;

      (pdfObject as any).contents = compressedBytes;
      dict.set(PDFName.of('Length'), pdfDoc.context.obj(compressedBytes.length));
      // The stream is now plain JPEG bytes
      dict.set(PDFName.of('Filter'), PDFName.of('DCTDecode'));
      dict.delete(PDFName.of('DecodeParms'));
    } catch (error) {
      console.warn(`Failed to compress image stream at ref ${ref}, skipping:`, error);
    }
  }

  onProgress?.(total, total);
  const pdfBytes = await pdfDoc.save({ useObjectStreams: false });
  const newName = file.name.replace(/\.[^/.]+$/, "") + "_compressed.pdf";
  return new File([pdfBytes as any], newName, { type: 'application/pdf' });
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
    const filter = obj.dict.get(PDFName.of('Filter'));
    const names =
      filter instanceof PDFName
        ? [filter.decodeText()]
        : filter instanceof PDFArray
          ? filter.asArray().map((f) => (f instanceof PDFName ? f.decodeText() : ''))
          : [];
    if (names[names.length - 1] === 'DCTDecode' && names.slice(0, -1).every((f) => f === 'FlateDecode')) jpeg++;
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
