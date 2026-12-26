import { getPdfJs } from './pdfThumbnails';

/** An open PDF that can draw one large page at a time. Call close() when done. */
export interface PdfPageView {
  /** A page (0-based) as an image URL. The caller revokes it. */
  draw(page: number, width: number, signal: AbortSignal): Promise<string>;
  close(): void;
}

/** Longest side of a drawn page, so very tall pages don't exhaust a phone's memory. */
const MAX_SIDE = 2600;

export async function openPdfPageView(file: File): Promise<PdfPageView> {
  const { getDocument } = await getPdfJs();
  const task = getDocument({ data: await file.arrayBuffer() });
  try {
    const pdf = await task.promise;
    return {
      async draw(index, width, signal) {
        const page = await pdf.getPage(index + 1);
        signal.throwIfAborted();
        const size = page.getViewport({ scale: 1 });
        const scale = Math.min(width / size.width, MAX_SIDE / Math.max(size.width, size.height));
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement('canvas');
        canvas.width = Math.ceil(viewport.width);
        canvas.height = Math.ceil(viewport.height);
        const render = page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport });
        const cancel = () => render.cancel();
        signal.addEventListener('abort', cancel, { once: true });
        try {
          await render.promise;
          const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.9));
          signal.throwIfAborted();
          if (!blob) throw new Error('Could not draw the page');
          return URL.createObjectURL(blob);
        } finally {
          signal.removeEventListener('abort', cancel);
          canvas.width = canvas.height = 0;
          page.cleanup();
        }
      },
      close: () => void task.destroy().catch(() => {}),
    };
  } catch (error) {
    await task.destroy().catch(() => {});
    throw error;
  }
}
