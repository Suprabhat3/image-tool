import type { PDFDocumentProxy } from 'pdfjs-dist';
import { openPdfDocument } from './pdfThumbnails';

/** An open PDF that can draw one large page at a time. Call close() when done. */
export interface PdfPageView {
  /** A page (0-based) as an image URL. The caller revokes it. */
  draw(page: number, width: number, signal: AbortSignal): Promise<string>;
  close(): void;
}

/** Longest side of a drawn page, so very tall pages don't exhaust a phone's memory. */
const MAX_SIDE = 2600;

/**
 * Draw one page (0-based) to an image file. `scaleFor` gets the page's size in
 * points (1/72 inch) and returns pixels per point.
 */
export async function drawPage(
  pdf: PDFDocumentProxy,
  index: number,
  scaleFor: (size: { width: number; height: number }) => number,
  type: 'image/jpeg' | 'image/png',
  quality: number,
  signal: AbortSignal
): Promise<Blob> {
  const page = await pdf.getPage(index + 1);
  signal.throwIfAborted();
  const viewport = page.getViewport({ scale: scaleFor(page.getViewport({ scale: 1 })) });
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(viewport.width));
  canvas.height = Math.max(1, Math.round(viewport.height));
  const render = page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport });
  const cancel = () => render.cancel();
  signal.addEventListener('abort', cancel, { once: true });
  try {
    await render.promise;
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
    signal.throwIfAborted();
    if (!blob) throw new Error('Could not draw the page');
    return blob;
  } finally {
    signal.removeEventListener('abort', cancel);
    canvas.width = canvas.height = 0;
    page.cleanup();
  }
}

export async function openPdfPageView(file: File): Promise<PdfPageView> {
  const task = await openPdfDocument(await file.arrayBuffer());
  try {
    const pdf = await task.promise;
    return {
      async draw(index, width, signal) {
        const fit = (size: { width: number; height: number }) =>
          Math.min(width / size.width, MAX_SIDE / Math.max(size.width, size.height));
        return URL.createObjectURL(await drawPage(pdf, index, fit, 'image/jpeg', 0.9, signal));
      },
      close: () => void task.destroy().catch(() => {}),
    };
  } catch (error) {
    await task.destroy().catch(() => {});
    throw error;
  }
}
