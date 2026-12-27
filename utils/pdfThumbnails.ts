let pdfjsLib: typeof import('pdfjs-dist') | null = null;

async function getPdfJs() {
  if (!pdfjsLib) {
    pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString(); // bundled locally: no third-party fetch
  }
  return pdfjsLib;
}

/**
 * Open a PDF with pdf.js. Always use this rather than getDocument(): it tells
 * pdf.js where its image decoders, fonts and character maps are, without which
 * some scans come out blank. The caller destroys the returned task.
 */
export async function openPdfDocument(data: ArrayBuffer, password?: string) {
  const { getDocument } = await getPdfJs();
  const base = `${window.location.origin}/pdfjs`; // copied there by scripts/copy-pdfjs.mjs
  return getDocument({
    data,
    password,
    wasmUrl: `${base}/wasm/`,
    cMapUrl: `${base}/cmaps/`,
    standardFontDataUrl: `${base}/standard_fonts/`,
  });
}

export interface ThumbnailOptions {
  /** Stop drawing when aborted; the returned promise rejects with the abort reason. */
  signal?: AbortSignal;
  /** Hand over the first `count` thumbnails early, when there are more to come. */
  early?: { count: number; onReady: (thumbs: string[]) => void };
}

/**
 * Render small page thumbnails (data URLs) for a PDF.
 * Pages are 1-indexed; renders all pages up to maxPages.
 * The document and its worker are always released, even on failure or abort.
 */
export async function renderPdfThumbnails(
  file: File,
  maxPages: number = 100,
  targetWidth: number = 120,
  { signal, early }: ThumbnailOptions = {}
): Promise<string[]> {
  signal?.throwIfAborted();
  const data = await file.arrayBuffer();
  signal?.throwIfAborted();
  const task = await openPdfDocument(data);

  try {
    const pdf = await task.promise;
    const count = Math.min(pdf.numPages, maxPages);
    const thumbs: string[] = [];

    for (let i = 1; i <= count; i++) {
      signal?.throwIfAborted();
      const page = await pdf.getPage(i);
      const viewport = page.getViewport({ scale: 1 });
      const scale = targetWidth / viewport.width;
      const scaled = page.getViewport({ scale });

      const canvas = document.createElement('canvas');
      canvas.width = Math.ceil(scaled.width);
      canvas.height = Math.ceil(scaled.height);
      const ctx = canvas.getContext('2d')!;
      await page.render({ canvas, canvasContext: ctx, viewport: scaled }).promise;
      thumbs.push(canvas.toDataURL('image/jpeg', 0.7));
      canvas.width = canvas.height = 0;
      page.cleanup();

      if (early && i === early.count && i < count) {
        signal?.throwIfAborted();
        early.onReady([...thumbs]);
      }
    }

    return thumbs;
  } finally {
    // pdf.cleanup() alone keeps the worker and the document bytes alive.
    await task.destroy().catch(() => {});
  }
}
