import { drawPage } from './pdfPageView';
import { openPdfDocument } from './pdfThumbnails';

export type PageImageType = 'image/jpeg' | 'image/png';

/** iPhones can't draw a canvas above about 16.7 million pixels; they return a blank one. */
export const MAX_PIXELS = 16_000_000;

/**
 * Pixels per point for a page of this size (in points, 1/72 inch) at the wanted
 * sharpness, lowered only if the picture would be too big for a phone to draw.
 */
export function exportScale(size: { width: number; height: number }, dpi: number): number {
  return Math.min(dpi / 72, Math.sqrt(MAX_PIXELS / (size.width * size.height)));
}

/** "report_page_03.jpg", padded so the files sort in page order. A one-page PDF needs no number. */
export function pageImageName(pdfName: string, page: number, pageCount: number, type: PageImageType): string {
  const base = pdfName.replace(/\.[^/.]+$/, '');
  const ext = type === 'image/png' ? 'png' : 'jpg';
  if (pageCount === 1) return `${base}_converted.${ext}`;
  return `${base}_page_${String(page + 1).padStart(String(pageCount).length, '0')}.${ext}`;
}

function crc32(bytes: Uint8Array): number {
  let crc = ~0;
  for (const byte of bytes) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

/**
 * Write the resolution into the image, so Word and print programs place it at
 * the page's real size. Browsers leave it out. Pixels are not touched, and an
 * image laid out in an unexpected way is returned as it is.
 */
export function withResolution(image: Uint8Array, dpi: number): Uint8Array {
  const view = new DataView(image.buffer, image.byteOffset, image.byteLength);

  // JPEG: the resolution goes in the JFIF header, right after the 2-byte start marker.
  if (image.length > 20 && view.getUint16(0) === 0xffd8) {
    const hasHeader = view.getUint16(2) === 0xffe0 && view.getUint32(6) === 0x4a464946;
    const header = hasHeader
      ? image.slice(2, 20)
      : Uint8Array.of(0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 0, 0, 0, 0, 0);
    header[11] = 1; // dots per inch
    new DataView(header.buffer).setUint16(12, Math.round(dpi));
    new DataView(header.buffer).setUint16(14, Math.round(dpi));
    const rest = image.subarray(hasHeader ? 20 : 2);
    const out = new Uint8Array(2 + header.length + rest.length);
    out.set(image.subarray(0, 2));
    out.set(header, 2);
    out.set(rest, 2 + header.length);
    return out;
  }

  // PNG: add a pHYs chunk after the 33 bytes of signature and IHDR.
  if (image.length > 33 && view.getUint32(0) === 0x89504e47) {
    const chunk = new Uint8Array(21);
    const data = new DataView(chunk.buffer);
    const perMetre = Math.round(dpi / 0.0254);
    data.setUint32(0, 9);
    data.setUint32(4, 0x70485973); // "pHYs"
    data.setUint32(8, perMetre);
    data.setUint32(12, perMetre);
    data.setUint8(16, 1);
    data.setUint32(17, crc32(chunk.subarray(4, 17)));
    const out = new Uint8Array(image.length + chunk.length);
    out.set(image.subarray(0, 33));
    out.set(chunk, 33);
    out.set(image.subarray(33), 33 + chunk.length);
    return out;
  }
  return image;
}

export interface PdfToImagesOptions {
  /** 0-based pages, in the order wanted. */
  pages: number[];
  dpi: number;
  type: PageImageType;
  /** 0–1, for JPG only. */
  quality: number;
  signal: AbortSignal;
  onProgress?: (done: number, total: number) => void;
}

export interface PageImages {
  files: File[];
  /** Pages (0-based) too large to draw at the chosen sharpness, saved a little smaller. */
  reduced: number[];
}

/** Each chosen page as its own image. Rejects with the abort reason if cancelled. */
export async function pdfToImages(file: File, options: PdfToImagesOptions): Promise<PageImages> {
  const { pages, dpi, type, quality, signal, onProgress } = options;
  const task = await openPdfDocument(await file.arrayBuffer());
  try {
    const pdf = await task.promise;
    const files: File[] = [];
    const reduced: number[] = [];
    for (const [i, index] of pages.entries()) {
      signal.throwIfAborted();
      onProgress?.(i, pages.length);
      let scale = 1;
      const blob = await drawPage(pdf, index, (size) => (scale = exportScale(size, dpi)), type, quality, signal);
      if (scale < (dpi / 72) * 0.99) reduced.push(index);
      const bytes = withResolution(new Uint8Array(await blob.arrayBuffer()), scale * 72);
      files.push(new File([bytes as BlobPart], pageImageName(file.name, index, pdf.numPages, type), { type }));
    }
    onProgress?.(pages.length, pages.length);
    return { files, reduced };
  } finally {
    await task.destroy().catch(() => {});
  }
}
