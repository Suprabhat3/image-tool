import { PDFDocument } from 'pdf-lib';
import type { PageSize } from './pdfProcessor';

/**
 * Images → PDF that stays small.
 *
 * A phone photo is often 4000×3000 px and 3–6 MB, but on an A4 page it is
 * printed about 19 cm wide. At 150 dpi that needs ~1100 px, not 4000. So
 * every image is resized to the size it is actually printed at (for the
 * chosen quality), then saved as JPEG. Ten photos come out at a few MB
 * instead of 50.
 *
 * Screenshots and graphics (PNG/GIF/BMP sources) also try PNG and keep it
 * when it is about as small, so text in screenshots stays crisp.
 */

export type ImagePdfQuality = 'small' | 'balanced' | 'high' | 'original';
export type ImagePdfOrientation = 'portrait' | 'landscape' | 'auto';

export const IMAGE_PDF_QUALITY: Record<ImagePdfQuality, { dpi: number; jpeg: number; label: string }> = {
  small: { dpi: 110, jpeg: 0.62, label: 'Small file' },
  balanced: { dpi: 160, jpeg: 0.78, label: 'Balanced' },
  high: { dpi: 240, jpeg: 0.88, label: 'High quality' },
  original: { dpi: Infinity, jpeg: 0.92, label: 'Original images' },
};

export interface ImagesPdfOptions {
  pageSize: PageSize;
  /** 'auto' turns each page to match its image (wide photo → landscape page). */
  orientation: ImagePdfOrientation;
  /** In mm. */
  margin: number;
  quality: ImagePdfQuality;
  /** 1 = one image per page (default); 2+ = a grid with this many per row. */
  perRow?: number;
}

export interface ImageSource {
  file: File;
  /** Natural size, already turned upright (EXIF). */
  width: number;
  height: number;
}

const PAGE_MM: Record<PageSize, { width: number; height: number }> = {
  a4: { width: 210, height: 297 },
  a3: { width: 297, height: 420 },
  a5: { width: 148, height: 210 },
  letter: { width: 215.9, height: 279.4 },
};

const PT_PER_MM = 72 / 25.4;

/* ------------------------------------------------------------------ */
/* Decoding and encoding                                               */
/* ------------------------------------------------------------------ */

/** EXIF orientation of a JPEG (1 = upright, or not a JPEG / no tag). */
export async function jpegOrientation(file: File): Promise<number> {
  try {
    const view = new DataView(await file.slice(0, 128 * 1024).arrayBuffer());
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return 1;
    let offset = 2;
    while (offset + 4 < view.byteLength) {
      const marker = view.getUint16(offset);
      const size = view.getUint16(offset + 2);
      if (marker === 0xffe1 && view.getUint32(offset + 4) === 0x45786966) {
        const tiff = offset + 10;
        const little = view.getUint16(tiff) === 0x4949;
        const ifd = tiff + view.getUint32(tiff + 4, little);
        const entries = view.getUint16(ifd, little);
        for (let i = 0; i < entries; i++) {
          const entry = ifd + 2 + i * 12;
          if (entry + 10 > view.byteLength) break;
          if (view.getUint16(entry, little) === 0x0112) return view.getUint16(entry + 8, little) || 1;
        }
        return 1;
      }
      if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) break;
      offset += 2 + size;
    }
  } catch {
    /* unreadable header: treat as upright */
  }
  return 1;
}

type Drawable = ImageBitmap | HTMLImageElement | HTMLCanvasElement;

/** Decode an image upright (EXIF applied). Caller must call release(). */
export async function decodeImage(file: Blob): Promise<{ image: Drawable; width: number; height: number; release: () => void }> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { image: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      /* fall back to <img> (e.g. older Safari with some formats) */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image'));
      el.src = url;
    });
    await img.decode?.().catch(() => undefined);
    return { image: img, width: img.naturalWidth, height: img.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

export function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode image'))), type, quality);
  });
}

/** Draw an image onto a white canvas of the given size, with good downscaling. */
export function drawToCanvas(image: Drawable, width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(image, 0, 0, width, height);
  return canvas;
}

const isGraphicSource = (file: File) => /^image\/(png|gif|bmp)$/.test(file.type);

/**
 * Bytes to embed for one image, sized for a box of maxW×maxH device pixels.
 * Keeps the original file when it is already a small, upright JPEG/PNG.
 */
async function encodeForPdf(
  file: File,
  maxW: number,
  maxH: number,
  quality: ImagePdfQuality
): Promise<{ bytes: Uint8Array; kind: 'jpg' | 'png'; width: number; height: number }> {
  const preset = IMAGE_PDF_QUALITY[quality];
  const upright = file.type === 'image/jpeg' ? (await jpegOrientation(file)) === 1 : true;

  // "Original": embed the file untouched whenever the PDF format allows it.
  if (quality === 'original' && upright && (file.type === 'image/jpeg' || file.type === 'image/png')) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    return { bytes, kind: file.type === 'image/png' ? 'png' : 'jpg', width: 0, height: 0 };
  }

  const decoded = await decodeImage(file);
  try {
    const scale = Math.min(1, maxW / decoded.width, maxH / decoded.height);
    const width = Math.max(1, Math.round(decoded.width * scale));
    const height = Math.max(1, Math.round(decoded.height * scale));
    const canvas = drawToCanvas(decoded.image, width, height);
    try {
      let best: { blob: Blob; kind: 'jpg' | 'png' } = {
        blob: await canvasToBlob(canvas, 'image/jpeg', preset.jpeg),
        kind: 'jpg',
      };
      if (isGraphicSource(file)) {
        const png = await canvasToBlob(canvas, 'image/png');
        if (png.size <= best.blob.size * 1.25) best = { blob: png, kind: 'png' };
      }
      // Never make an image bigger than the original file when we didn't shrink it.
      const canReuse =
        scale >= 0.999 && upright && (file.type === 'image/jpeg' || file.type === 'image/png') && file.size <= best.blob.size;
      if (canReuse) {
        return {
          bytes: new Uint8Array(await file.arrayBuffer()),
          kind: file.type === 'image/png' ? 'png' : 'jpg',
          width,
          height,
        };
      }
      return { bytes: new Uint8Array(await best.blob.arrayBuffer()), kind: best.kind, width, height };
    } finally {
      canvas.width = canvas.height = 0;
    }
  } finally {
    decoded.release();
  }
}

/* ------------------------------------------------------------------ */
/* Layout                                                              */
/* ------------------------------------------------------------------ */

function fit(w: number, h: number, maxW: number, maxH: number) {
  const s = Math.min(maxW / w, maxH / h);
  return { width: w * s, height: h * s };
}

/** Build the PDF. Returns the finished file. */
export async function buildImagesPdf(
  images: ImageSource[],
  options: ImagesPdfOptions,
  filename = 'images.pdf',
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  if (!images.length) throw new Error('Add at least one image.');
  const { pageSize, margin, quality } = options;
  const perRow = Math.max(1, Math.floor(options.perRow ?? 1));
  const dpi = IMAGE_PDF_QUALITY[quality].dpi;
  const pdf = await PDFDocument.create();
  const base = PAGE_MM[pageSize];

  const pageFor = (landscape: boolean) => {
    const wMm = landscape ? base.height : base.width;
    const hMm = landscape ? base.width : base.height;
    const m = Math.min(Math.max(0, margin), Math.min(wMm, hMm) / 2 - 10);
    return { w: wMm * PT_PER_MM, h: hMm * PT_PER_MM, m: m * PT_PER_MM };
  };
  /** Device pixels needed to print a box this many points wide at the chosen dpi. */
  const px = (pt: number) => (Number.isFinite(dpi) ? Math.ceil((pt / 72) * dpi) : 100_000);

  onProgress?.(0, images.length);

  const embed = async (img: ImageSource, boxW: number, boxH: number) => {
    const drawn = fit(img.width || 1, img.height || 1, boxW, boxH);
    const embedBytes = async (q: ImagePdfQuality) => {
      const enc = await encodeForPdf(img.file, px(drawn.width), px(drawn.height), q);
      return enc.kind === 'png' ? pdf.embedPng(enc.bytes) : pdf.embedJpg(enc.bytes);
    };
    let embedded;
    try {
      embedded = await embedBytes(quality);
    } catch (error) {
      // Some untouched originals (unusual PNG/JPEG variants) can't be embedded as-is; re-save them.
      if (quality !== 'original') throw error;
      embedded = await embedBytes('high');
    }
    // Use the embedded image's own proportions (exact even if EXIF data disagreed).
    return { embedded, size: fit(embedded.width, embedded.height, boxW, boxH) };
  };

  if (perRow === 1) {
    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const landscape = options.orientation === 'auto' ? img.width > img.height : options.orientation === 'landscape';
      const { w, h, m } = pageFor(landscape);
      const page = pdf.addPage([w, h]);
      const { embedded, size } = await embed(img, w - 2 * m, h - 2 * m);
      page.drawImage(embedded, {
        x: (w - size.width) / 2,
        y: (h - size.height) / 2,
        width: size.width,
        height: size.height,
      });
      onProgress?.(i + 1, images.length);
    }
  } else {
    // Grid: auto picks the direction most images share.
    const wide = images.filter((i) => i.width > i.height).length;
    const landscape = options.orientation === 'auto' ? wide > images.length / 2 : options.orientation === 'landscape';
    const { w, h, m } = pageFor(landscape);
    const contentW = w - 2 * m;
    const contentH = h - 2 * m;
    const gap = 3 * PT_PER_MM;
    const cellW = (contentW - gap * (perRow - 1)) / perRow;
    const rows = Math.max(1, Math.floor((contentH + gap) / (cellW + gap)));
    const cellH = (contentH - gap * (rows - 1)) / rows;
    const perPage = perRow * rows;
    let page = pdf.addPage([w, h]);
    for (let i = 0; i < images.length; i++) {
      const slot = i % perPage;
      if (i > 0 && slot === 0) page = pdf.addPage([w, h]);
      const col = slot % perRow;
      const row = Math.floor(slot / perRow);
      const { embedded, size } = await embed(images[i], cellW, cellH);
      const cellX = m + col * (cellW + gap);
      const cellTop = h - m - row * (cellH + gap);
      page.drawImage(embedded, {
        x: cellX + (cellW - size.width) / 2,
        y: cellTop - cellH + (cellH - size.height) / 2,
        width: size.width,
        height: size.height,
      });
      onProgress?.(i + 1, images.length);
    }
  }

  const bytes = await pdf.save({ useObjectStreams: true });
  return new File([bytes as BlobPart], filename, { type: 'application/pdf' });
}

/** Small preview image (data URL) for lists and thumbnails. */
export async function makeThumbnail(file: Blob, maxSide = 480): Promise<{ dataUrl: string; width: number; height: number }> {
  const decoded = await decodeImage(file);
  try {
    const s = Math.min(1, maxSide / Math.max(decoded.width, decoded.height));
    const canvas = drawToCanvas(decoded.image, Math.max(1, Math.round(decoded.width * s)), Math.max(1, Math.round(decoded.height * s)));
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    canvas.width = canvas.height = 0;
    return { dataUrl, width: decoded.width, height: decoded.height };
  } finally {
    decoded.release();
  }
}
