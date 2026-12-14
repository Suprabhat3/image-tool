let pdfjsLib: typeof import('pdfjs-dist') | null = null;

async function getPdfJs() {
  if (!pdfjsLib) {
    pdfjsLib = await import('pdfjs-dist');
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString(); // bundled locally: no third-party fetch
  }
  return pdfjsLib;
}

/**
 * Render small page thumbnails (data URLs) for a PDF.
 * Pages are 1-indexed; renders all pages up to maxPages.
 */
export async function renderPdfThumbnails(
  file: File,
  maxPages: number = 100,
  targetWidth: number = 120
): Promise<string[]> {
  const { getDocument } = await getPdfJs();
  const pdf = await getDocument({ data: await file.arrayBuffer() }).promise;
  const count = Math.min(pdf.numPages, maxPages);
  const thumbs: string[] = [];

  for (let i = 1; i <= count; i++) {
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
  }

  await pdf.cleanup();
  return thumbs;
}
