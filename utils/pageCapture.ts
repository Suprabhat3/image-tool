import { PDFDocument, PDFRef } from 'pdf-lib';
import { canvasToJpegBytes, loadSvgImage, supportsBrowserRendering } from './htmlToPdf';
import { canvasToBlob, decodeImage } from './imagesToPdf';
import { addLinks, drawTextLayer, type LinkBox, type TextRunBox } from './pdfTextLayer';
import type { OfficeFonts } from './officeFonts';

/**
 * Turns a page laid out in HTML into a PDF page. Shared by the Word, Excel and
 * PowerPoint converters.
 *
 * The browser draws the page into a picture at print quality, which fills the
 * PDF page. An invisible text layer on top keeps words selectable.
 */

export const PT_PER_PX = 72 / 96;
/** Stay under Safari's canvas limit of about 16.7 million pixels. */
const MAX_AREA_PX = 12_000_000;
const JPEG_QUALITY = 0.9;
/** Pictures larger than this are shrunk first; more detail wouldn't be visible. */
const MAX_PICTURE_PX = 2800;

export const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Let layout finish. Frames don't tick in a background tab, so never wait on them alone. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await Promise.race([new Promise<void>((resolve) => requestAnimationFrame(() => resolve())), delay(50)]);
  }
}

/** Off-screen stage. The shadow root keeps the site's own CSS away from the page. */
export function attachHost(width: number, height: number): HTMLElement {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    `all:initial;display:block;position:fixed;left:0;top:0;width:${width}px;height:${height}px;` +
    'overflow:hidden;opacity:0;pointer-events:none;z-index:-1;';
  host.attachShadow({ mode: 'open' });
  document.body.append(host);
  return host;
}

export interface CaptureOptions {
  /** Page size in CSS pixels (96 per inch). */
  width: number;
  height: number;
  /** Width of the page picture in pixels. */
  targetWidth: number;
  fonts: OfficeFonts;
  pictures: PictureCache;
  /** Style rules the page needs besides its inline styles. */
  css?: string;
}

/** Add one PDF page that looks like this element. The element must be in the document. */
export async function addCapturedPage(
  pdf: PDFDocument,
  textFont: PDFRef,
  element: HTMLElement,
  options: CaptureOptions
): Promise<void> {
  const { width, height } = options;
  const { runs, links } = readText(element);
  const canvas = await drawElement(element, options);
  const jpeg = await canvasToJpegBytes(canvas, JPEG_QUALITY);
  canvas.width = canvas.height = 0;

  const page = pdf.addPage([width * PT_PER_PX, height * PT_PER_PX]);
  const image = await pdf.embedJpg(jpeg);
  page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
  drawTextLayer(page, textFont, runs);
  addLinks(page, links);
}

/** Where every word and web link sits on the page, in PDF points. */
function readText(element: HTMLElement): { runs: TextRunBox[]; links: LinkBox[] } {
  const origin = element.getBoundingClientRect();
  const toPage = (r: DOMRect) => ({
    x: (r.left - origin.left) * PT_PER_PX,
    y: (r.top - origin.top) * PT_PER_PX,
    width: r.width * PT_PER_PX,
    height: r.height * PT_PER_PX,
  });
  const onPage = (r: DOMRect) =>
    r.width > 0 && r.height > 0 && r.right > origin.left && r.left < origin.right && r.bottom > origin.top && r.top < origin.bottom;

  const runs: TextRunBox[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  let previous: { run: TextRunBox; rect: DOMRect; reachesEnd: boolean } | null = null;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    for (const match of text.matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const rect = range.getBoundingClientRect();
      if (!onPage(rect)) continue;
      // A word can be split over several elements, for example when part of it is bold.
      if (
        previous?.reachesEnd &&
        match.index === 0 &&
        Math.abs(rect.left - previous.rect.right) < 0.75 &&
        rect.top < previous.rect.bottom &&
        rect.bottom > previous.rect.top
      ) {
        previous.run.joinsNext = true;
      }
      const run: TextRunBox = { text: match[0], ...toPage(rect) };
      runs.push(run);
      previous = { run, rect, reachesEnd: match.index + match[0].length === text.length };
    }
  }
  const links: LinkBox[] = [];
  element.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => {
    if (!/^(https?|mailto|tel):/i.test(a.href)) return;
    for (const rect of Array.from(a.getClientRects())) if (onPage(rect)) links.push({ url: a.href, ...toPage(rect) });
  });
  return { runs, links };
}

/** Draw an element into a canvas with the browser's own engine. */
export async function drawElement(element: HTMLElement, options: CaptureOptions): Promise<HTMLCanvasElement> {
  const { width, height, fonts, pictures, css = '' } = options;
  const scale = Math.min(options.targetWidth / width, Math.sqrt(MAX_AREA_PX / (width * height)));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (await supportsBrowserRendering()) {
    const markup = (await pictures.inline(new XMLSerializer().serializeToString(element)))
      // Control characters are not allowed in XML.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]|&#x?(?:[0-8bcef]|1[0-9a-f]);/gi, '');
    const rules = css.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${width} ${height}">` +
      `<style>${fonts.cssFor(markup)}${rules}</style>` +
      `<foreignObject x="0" y="0" width="${width}" height="${height}">${markup}</foreignObject></svg>`;
    const { img, release } = await loadSvgImage(svg);
    await img.decode?.().catch(() => undefined);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    if (isWebKit()) {
      // Safari reports the picture as loaded before the images and fonts inside it are ready.
      await delay(250);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }
    release();
  } else {
    const { default: html2canvas } = await import('html2canvas');
    const drawn = await html2canvas(element, { scale, width, height, backgroundColor: '#ffffff', logging: false });
    ctx.drawImage(drawn, 0, 0, canvas.width, canvas.height);
  }
  return canvas;
}

const isWebKit = () => /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent);

/* ------------------------------------------------------------------ */
/* Pictures                                                            */
/* ------------------------------------------------------------------ */

/** Pictures from the file, as data URLs: an SVG can't load blob: addresses. Reused across pages. */
export class PictureCache {
  /** File path or picture id → blob URL. */
  readonly urls = new Map<string, string>();
  private readonly data = new Map<string, Promise<string>>();

  async inline(markup: string): Promise<string> {
    const found = new Set(markup.match(/blob:[^"'()\s&<>]+/g) ?? []);
    const replacements = new Map<string, string>();
    await Promise.all(
      [...found].map(async (url) => {
        let pending = this.data.get(url);
        if (!pending) {
          pending = toDataUrl(url).catch(() => 'data:,');
          this.data.set(url, pending);
        }
        replacements.set(url, await pending);
      })
    );
    return markup.replace(/blob:[^"'()\s&<>]+/g, (url) => replacements.get(url) ?? 'data:,');
  }

  dispose(): void {
    this.urls.forEach((url) => URL.revokeObjectURL(url));
    this.urls.clear();
    this.data.clear();
  }
}

async function toDataUrl(url: string): Promise<string> {
  let blob = await (await fetch(url)).blob();
  if (/^image\/(png|jpeg|webp|bmp)$/.test(blob.type)) {
    try {
      const source = await decodeImage(blob);
      const ratio = MAX_PICTURE_PX / Math.max(source.width, source.height);
      if (ratio < 1) {
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(source.width * ratio);
        canvas.height = Math.round(source.height * ratio);
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(source.image, 0, 0, canvas.width, canvas.height);
          blob = await canvasToBlob(canvas, blob.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.92);
        }
        canvas.width = canvas.height = 0;
      }
      source.release();
    } catch {
      /* use the picture as it is */
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
