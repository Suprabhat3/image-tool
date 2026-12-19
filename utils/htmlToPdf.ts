import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import type { PDFOptions, PageSize } from './pdfProcessor';

/**
 * HTML → PDF, used by the HTML and Markdown tools. (Office files: see docxToPdf.ts, excelToPdf.ts and pptxToPdf.ts.)
 *
 * How it works:
 * 1. The HTML is laid out off-screen at the real width of the page's text
 *    area (page width minus both margins), so 12pt text is 12pt in the PDF.
 * 2. Page breaks are chosen from the layout itself: each page ends at the
 *    last text line, image or table row that fits completely, so lines are
 *    never sliced in half and nothing runs into the bottom margin.
 * 3. Each page is drawn into its own picture, placed inside the margins,
 *    so all four margins are white and equal.
 * 4. Pages are rendered in chunks to stay under browser canvas limits
 *    (Safari caps a canvas at about 16.7 million pixels).
 */

/** CSS pixels per millimetre (CSS defines 96 px per inch). */
export const CSS_PX_PER_MM = 96 / 25.4;

/** Render resolution multiplier: 2 ≈ 192 dpi, sharp on screen and in print. */
const RENDER_SCALE = 2;
/** JPEG quality for page pictures: clean text at a fraction of the size of PNG photos. */
const PAGE_JPEG_QUALITY = 0.8;
/** Biggest canvas (in device pixels) drawn in one html2canvas pass. */
const MAX_CHUNK_AREA = 12_000_000;
const MAX_CHUNK_HEIGHT = 14_000;

/** Kept for older callers; the render width now follows the page instead. */
export const HTML_RENDER_WIDTH_PX = 794;

export const PAGE_DIMENSIONS: Record<PageSize, { width: number; height: number }> = {
  a4: { width: 210, height: 297 },
  a3: { width: 297, height: 420 },
  a5: { width: 148, height: 210 },
  letter: { width: 215.9, height: 279.4 },
};

export interface PageContentBox {
  pageWidthMm: number;
  pageHeightMm: number;
  /** Margin actually used (clamped so the text area is never tiny). */
  marginMm: number;
  contentWidthMm: number;
  contentHeightMm: number;
  /** Text-area size in CSS pixels: lay content out at this width to match the PDF exactly. */
  contentWidthPx: number;
  contentHeightPx: number;
}

/** Page and text-area sizes for a set of PDF options. Shared by the converter and live previews. */
export function pageContentBox(options: PDFOptions): PageContentBox {
  const dims = PAGE_DIMENSIONS[options.pageSize];
  const pageWidthMm = options.orientation === 'landscape' ? dims.height : dims.width;
  const pageHeightMm = options.orientation === 'landscape' ? dims.width : dims.height;
  const maxMargin = Math.min(pageWidthMm, pageHeightMm) / 2 - 30;
  const marginMm = Math.min(Math.max(0, options.margin || 0), Math.max(0, maxMargin));
  const contentWidthMm = pageWidthMm - 2 * marginMm;
  const contentHeightMm = pageHeightMm - 2 * marginMm;
  return {
    pageWidthMm,
    pageHeightMm,
    marginMm,
    contentWidthMm,
    contentHeightMm,
    contentWidthPx: Math.round(contentWidthMm * CSS_PX_PER_MM),
    contentHeightPx: Math.floor(contentHeightMm * CSS_PX_PER_MM),
  };
}

const RENDER_ROOT_ATTR = 'data-html-to-pdf-root';

async function waitForImages(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.onload = () => resolve();
          img.onerror = () => resolve();
        })
    )
  );
}

async function waitForLayout(): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts) {
    await document.fonts.ready;
  }
  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
  });
}

function attachRenderRoot(container: HTMLElement, widthPx: number): HTMLElement {
  const existing = document.querySelector(`[${RENDER_ROOT_ATTR}]`);
  if (existing) existing.remove();

  const root = document.createElement('div');
  root.setAttribute(RENDER_ROOT_ATTR, 'true');
  Object.assign(root.style, {
    position: 'fixed',
    top: '0',
    left: '0',
    width: `${widthPx}px`,
    overflow: 'visible',
    opacity: '0',
    pointerEvents: 'none',
    zIndex: '2147483646',
  });
  root.appendChild(container);
  document.body.appendChild(root);
  return root;
}

export function applyDefaultContentStyles(container: HTMLElement): void {
  Object.assign(container.style, {
    position: 'relative',
    background: '#ffffff',
    fontFamily: "'Segoe UI', system-ui, -apple-system, Roboto, Arial, sans-serif",
    fontSize: '11pt',
    lineHeight: '1.5',
    color: '#000000',
    boxSizing: 'border-box',
    overflowWrap: 'break-word',
  });

  // The page's own CSS reset flattens headings to body size; give them real sizes back.
  const headingSizes: Record<string, string> = { H1: '2em', H2: '1.5em', H3: '1.25em', H4: '1.1em', H5: '1em', H6: '0.9em' };
  container.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((el) => {
    const node = el as HTMLElement;
    if (!node.style.fontSize) node.style.fontSize = headingSizes[node.tagName];
    if (!node.style.fontWeight) node.style.fontWeight = '700';
    node.style.lineHeight = '1.25';
    node.style.margin = '1em 0 0.5em';
    node.style.color = '#000000';
  });
  container.querySelectorAll('p').forEach((el) => {
    (el as HTMLElement).style.margin = '0 0 0.75em';
    (el as HTMLElement).style.color = '#000000';
  });
  container.querySelectorAll('ul, ol').forEach((el) => {
    const node = el as HTMLElement;
    node.style.listStyleType = node.tagName === 'OL' ? 'decimal' : 'disc';
    node.style.paddingLeft = '1.5em';
    node.style.margin = '0 0 0.75em';
  });
  container.querySelectorAll('strong, b').forEach((el) => ((el as HTMLElement).style.fontWeight = '700'));
  container.querySelectorAll('em, i').forEach((el) => ((el as HTMLElement).style.fontStyle = 'italic'));
  container.querySelectorAll('a').forEach((el) => {
    (el as HTMLElement).style.color = '#1a4fb4';
    (el as HTMLElement).style.textDecoration = 'underline';
  });
  container.querySelectorAll('table').forEach((el) => {
    // Separate borders: html2canvas draws collapsed borders doubled.
    (el as HTMLElement).style.borderCollapse = 'separate';
    (el as HTMLElement).style.borderSpacing = '0';
    (el as HTMLElement).style.borderTop = '1px solid #ccc';
    (el as HTMLElement).style.borderLeft = '1px solid #ccc';
    (el as HTMLElement).style.width = '100%';
    (el as HTMLElement).style.marginBottom = '1em';
  });
  container.querySelectorAll('td, th').forEach((el) => {
    Object.assign((el as HTMLElement).style, {
      border: '0',
      borderRight: '1px solid #ccc',
      borderBottom: '1px solid #ccc',
      padding: '4px 8px',
      color: '#000000',
      verticalAlign: 'top',
      overflowWrap: 'anywhere',
    });
  });
  container.querySelectorAll('th').forEach((el) => ((el as HTMLElement).style.fontWeight = '700'));
  container.querySelectorAll('img').forEach((el) => {
    (el as HTMLElement).style.maxWidth = '100%';
    (el as HTMLElement).style.height = 'auto';
    (el as HTMLElement).style.display = 'block';
  });
  container.querySelectorAll('pre, code').forEach((el) => {
    Object.assign((el as HTMLElement).style, {
      fontFamily: 'Consolas, Menlo, monospace',
      background: '#f5f5f5',
      color: '#000000',
      padding: el.tagName === 'PRE' ? '12px' : '2px 4px',
      borderRadius: '4px',
    });
  });
  container.querySelectorAll('pre').forEach((el) => ((el as HTMLElement).style.whiteSpace = 'pre-wrap'));
  container.querySelectorAll('span, li, div').forEach((el) => {
    const node = el as HTMLElement;
    if (!node.style.color) node.style.color = '#000000';
  });
}

/* ------------------------------------------------------------------ */
/* Page breaks                                                         */
/* ------------------------------------------------------------------ */

type Span = [top: number, bottom: number];

interface Unbreakable {
  /** Must never be cut: text lines, pictures, rules. */
  strong: Span[];
  /** Better not cut, but may be if there's no other choice: table rows, quotes, figures, a heading with its first line. */
  soft: Span[];
}

function collectUnbreakable(container: HTMLElement, originTop: number, pageHeight: number, ratio = 1): Unbreakable {
  const strong: Span[] = [];
  const soft: Span[] = [];
  const toSpan = (rawTop: number, rawBottom: number): Span | null => {
    const top = (rawTop - originTop) / ratio;
    const bottom = (rawBottom - originTop) / ratio;
    const h = bottom - top;
    // Anything taller than most of a page has to be cut somewhere anyway.
    return h > 0.5 && h < pageHeight * 0.85 ? [top, bottom] : null;
  };

  const range = document.createRange();
  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.textContent || !node.textContent.trim()) continue;
    if (node.parentElement?.closest('style, script')) continue;
    range.selectNodeContents(node);
    for (const r of Array.from(range.getClientRects())) {
      const span = toSpan(r.top, r.bottom);
      if (span) strong.push(span);
    }
  }
  range.detach?.();

  container.querySelectorAll('img, svg, canvas, video, iframe, hr, input').forEach((el) => {
    const r = el.getBoundingClientRect();
    const span = toSpan(r.top, r.bottom);
    if (span) strong.push(span);
  });
  container.querySelectorAll('tr, blockquote, figure, pre, li').forEach((el) => {
    const r = el.getBoundingClientRect();
    const span = toSpan(r.top, r.bottom);
    if (span) soft.push(span);
  });
  // Keep a heading together with at least the first line after it.
  container.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((el) => {
    const r = el.getBoundingClientRect();
    const next = el.nextElementSibling?.getBoundingClientRect();
    const end = next && next.height > 0 ? Math.min(next.bottom, next.top + 28 * ratio) : r.bottom;
    const span = toSpan(r.top, Math.max(r.bottom, end));
    if (span) soft.push(span);
  });
  strong.sort((a, b) => a[0] - b[0]);
  soft.sort((a, b) => a[0] - b[0]);
  return { strong, soft };
}

/** Positions where the author asked for a new page (page-break-before/after, break-before/after). */
function collectForcedBreaks(container: HTMLElement, originTop: number, ratio = 1): number[] {
  const breaks: number[] = [];
  container.querySelectorAll<HTMLElement>('*').forEach((el) => {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (cs.breakBefore === 'page' || cs.pageBreakBefore === 'always') breaks.push((r.top - originTop) / ratio);
    if (cs.breakAfter === 'page' || cs.pageBreakAfter === 'always') {
      breaks.push((r.bottom - originTop) / ratio + (parseFloat(cs.marginBottom) || 0));
    }
  });
  return breaks.filter((b) => b > 1).sort((a, b) => a - b);
}

/**
 * Highest safe cut at or above `limit`: moves up past anything it would
 * slice. Returns null if that would leave the page emptier than `floor`.
 */
function findCut(limit: number, floor: number, spans: Span[]): number | null {
  const eps = 0.5;
  let cut = limit;
  for (let guard = 0; guard < 500; guard++) {
    let highest = Infinity;
    for (const [s, e] of spans) {
      if (s >= cut - eps) break;
      if (e > cut + eps && s < highest) highest = s;
    }
    if (highest === Infinity) return cut;
    cut = highest;
    if (cut < floor) return null;
  }
  return null;
}

/** Split the laid-out content into page-sized slices that never cut a line. */
function planPages(totalHeight: number, pageHeight: number, parts: Unbreakable, forced: number[]): Span[] {
  const all = [...parts.strong, ...parts.soft].sort((a, b) => a[0] - b[0]);
  const pages: Span[] = [];
  let top = 0;
  while (top < totalHeight - 1) {
    const limit = top + pageHeight;
    const forcedBreak = forced.find((f) => f > top + 1 && f <= limit + 0.5);
    if (forcedBreak !== undefined) {
      pages.push([top, Math.min(forcedBreak, totalHeight)]);
      top = forcedBreak;
      continue;
    }
    if (limit >= totalHeight) {
      pages.push([top, totalHeight]);
      break;
    }
    // 1. Keep rows, quotes and headings whole if the page stays at least ~60% full.
    // 2. Otherwise never cut a text line or picture, even if the page ends up shorter.
    // 3. Only content taller than a page (a huge picture) is ever cut.
    let cut =
      findCut(limit, top + pageHeight * 0.6, all) ?? findCut(limit, top + pageHeight * 0.15, parts.strong) ?? limit;
    if (cut < limit) {
      // Cut in the middle of the gap between lines, not right on the next line's top:
      // the renderer can draw text a few pixels off from where the browser measured it.
      let gapTop = top;
      for (const [s, e] of parts.strong) {
        if (s >= cut) break;
        if (e <= cut + 0.5 && e > gapTop) gapTop = e;
      }
      if (gapTop > top && gapTop < cut) cut = (gapTop + cut) / 2;
    }
    cut = Math.max(Math.floor(cut), top + 1);
    pages.push([top, cut]);
    top = cut;
  }
  // Drop slivers of empty space at the end (e.g. a trailing margin).
  return pages.filter(([s, e], i) => i === 0 || e - s > 2);
}

/**
 * Where each page starts and ends (CSS px from the top of the content), for
 * content already laid out at the text-area width. The PDF engine and the
 * live preview both use this, so the preview shows the PDF's real pages.
 * Works when the content is inside a CSS-scaled preview too.
 */
export function paginateLayout(container: HTMLElement, pageHeightPx: number): Span[] {
  const rect = container.getBoundingClientRect();
  const layoutHeight = container.offsetHeight;
  if (layoutHeight <= 0) return [[0, 0]];
  const ratio = rect.height > 0 ? rect.height / layoutHeight : 1;
  const spans = collectUnbreakable(container, rect.top, pageHeightPx, ratio);
  const forced = collectForcedBreaks(container, rect.top, ratio);
  return planPages(layoutHeight, pageHeightPx, spans, forced);
}

/* ------------------------------------------------------------------ */
/* Rendering                                                           */
/* ------------------------------------------------------------------ */

export function canvasToJpegBytes(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      async (blob) => {
        if (!blob) return reject(new Error('Failed to render document content.'));
        resolve(new Uint8Array(await blob.arrayBuffer()));
      },
      'image/jpeg',
      quality
    );
  });
}

export async function convertHtmlToPdf(
  html: string,
  options: PDFOptions,
  filename = 'document.pdf',
  styleApplier: (container: HTMLElement) => void = applyDefaultContentStyles
): Promise<File> {
  const trimmed = html.replace(/<p>\s*<\/p>/g, '').trim();
  if (!trimmed) {
    throw new Error('Document content is empty and cannot be converted.');
  }

  const box = pageContentBox(options);
  const container = document.createElement('div');
  container.innerHTML = html;
  styleApplier(container);
  // The PDF page supplies the margins; the content itself fills the text area exactly.
  Object.assign(container.style, {
    width: `${box.contentWidthPx}px`,
    padding: '0',
    margin: '0',
    display: 'flow-root',
    boxSizing: 'border-box',
    background: '#ffffff',
  });
  const first = Array.from(container.children).find((el) => el.tagName !== 'STYLE') as HTMLElement | undefined;
  if (first) first.style.marginTop = '0';

  // Preferred: the browser draws the pages itself, exactly like the live preview
  // (same isolated layout, same text positions). Fallback: html2canvas.
  const browserDraws = await supportsBrowserRendering();
  let root = browserDraws ? attachShadowRenderRoot(container, box.contentWidthPx) : attachRenderRoot(container, box.contentWidthPx);

  try {
    if (browserDraws) await inlineImages(container);
    await waitForImages(container);
    await waitForLayout();

    if (container.offsetHeight <= 0) throw new Error('Failed to render document content.');
    const pages = paginateLayout(container, box.contentHeightPx);

    let rendered: RenderedPage[] | null = null;
    if (browserDraws) {
      try {
        rendered = await renderPagesWithBrowser(container, pages, box.contentWidthPx);
      } catch (error) {
        console.warn('Browser page rendering failed, falling back to html2canvas:', error);
        root.remove();
        root = attachRenderRoot(container, box.contentWidthPx);
        await waitForLayout();
      }
    }
    // The fallback lays out in the page itself, so plan again for its layout.
    if (!rendered) rendered = await renderPagesWithHtml2Canvas(container, root, browserDraws ? paginateLayout(container, box.contentHeightPx) : pages, box.contentWidthPx);

    const pdf = new jsPDF({
      orientation: options.orientation === 'landscape' ? 'l' : 'p',
      unit: 'mm',
      format: [box.pageWidthMm, box.pageHeightMm],
      compress: true,
    });
    rendered.forEach((page, i) => {
      if (i > 0) pdf.addPage([box.pageWidthMm, box.pageHeightMm], options.orientation === 'landscape' ? 'l' : 'p');
      pdf.addImage(
        page.bytes,
        'JPEG',
        box.marginMm,
        box.marginMm,
        box.contentWidthPx / CSS_PX_PER_MM,
        page.heightCss / CSS_PX_PER_MM,
        undefined,
        'NONE'
      );
    });

    const blob = pdf.output('blob');
    return new File([blob], filename, { type: 'application/pdf' });
  } finally {
    root.remove();
  }
}

interface RenderedPage {
  bytes: Uint8Array;
  /** Height of the slice in CSS px. */
  heightCss: number;
}

/* ---------------------- Browser (foreignObject) ---------------------- */

let browserRenderingSupport: Promise<boolean> | null = null;

export function loadSvgImage(svg: string): Promise<{ img: HTMLImageElement; release: () => void }> {
  // A data: URL, not a blob: URL. Chrome treats blob: SVGs with HTML inside as
  // cross-origin and locks the canvas, which would force the html2canvas fallback.
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ img, release: () => undefined });
    img.onerror = () => reject(new Error('Could not draw the page'));
    img.src = url;
  });
}

/** Can this browser draw HTML into a canvas via SVG and read the pixels back? (Not older Safari.) */
export function supportsBrowserRendering(): Promise<boolean> {
  browserRenderingSupport ??= (async () => {
    try {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><foreignObject width="8" height="8">' +
        '<div xmlns="http://www.w3.org/1999/xhtml" style="width:8px;height:8px;background:rgb(0,160,0)"></div>' +
        '</foreignObject></svg>';
      const { img, release } = await loadSvgImage(svg);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 8;
      const ctx = canvas.getContext('2d');
      if (!ctx) return false;
      ctx.drawImage(img, 0, 0);
      release();
      const [r, g] = ctx.getImageData(4, 4, 1, 1).data; // throws if the canvas is tainted
      await canvasToJpegBytes(canvas, 0.5); // so does exporting
      return g > 120 && r < 60;
    } catch {
      return false;
    }
  })();
  return browserRenderingSupport;
}

/** Off-screen host whose shadow root keeps the site's CSS away, like the preview. */
function attachShadowRenderRoot(container: HTMLElement, widthPx: number): HTMLElement {
  const root = attachRenderRoot(document.createElement('div'), widthPx);
  root.replaceChildren();
  // Nothing inherited from the site (letter-spacing, smoothing…): the SVG page won't have it either.
  root.style.cssText = `all: initial; display: block; ${root.style.cssText}`;
  const shadow = root.attachShadow({ mode: 'open' });
  shadow.append(container);
  return root;
}

/** Pictures inside an SVG can't load from the web, so turn them into data URLs first. */
async function inlineImages(container: HTMLElement): Promise<void> {
  const images = Array.from(container.querySelectorAll('img')).filter((img) => {
    const src = img.getAttribute('src') ?? '';
    return src && !src.startsWith('data:');
  });
  await Promise.all(
    images.map(async (img) => {
      try {
        const response = await fetch(img.src, { mode: 'cors' });
        if (!response.ok) throw new Error(String(response.status));
        const blob = await response.blob();
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(reader.error);
          reader.readAsDataURL(blob);
        });
        img.setAttribute('src', dataUrl);
        img.removeAttribute('srcset');
      } catch {
        // The site doesn't allow it to be copied; leave it out rather than fail.
        img.removeAttribute('srcset');
      }
    })
  );
}

async function renderPagesWithBrowser(container: HTMLElement, pages: Span[], widthPx: number): Promise<RenderedPage[]> {
  const markup = new XMLSerializer().serializeToString(container);
  const scale = RENDER_SCALE;
  const out: RenderedPage[] = [];
  for (const [top, bottom] of pages) {
    const height = Math.max(1, Math.ceil(bottom - top));
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx * scale}" height="${height * scale}" viewBox="0 0 ${widthPx} ${height}">` +
      `<foreignObject x="0" y="0" width="${widthPx}" height="${height}">` +
      `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${widthPx}px;height:${height}px;overflow:hidden;margin:0;padding:0;background:#ffffff">` +
      `<div style="position:relative;top:${-top}px">${markup}</div>` +
      `</div></foreignObject></svg>`;
    const { img, release } = await loadSvgImage(svg);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(widthPx * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas not supported');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    release();
    out.push({ bytes: await canvasToJpegBytes(canvas, PAGE_JPEG_QUALITY), heightCss: height });
    canvas.width = canvas.height = 0;
  }
  return out;
}

/* ----------------------------- html2canvas ---------------------------- */

async function renderPagesWithHtml2Canvas(
  container: HTMLElement,
  root: HTMLElement,
  pages: Span[],
  widthPx: number
): Promise<RenderedPage[]> {
  const scale = RENDER_SCALE;
  const widthDevice = widthPx * scale;
  const maxChunkCss = Math.max(
    pages.reduce((m, [s, e]) => Math.max(m, e - s), 1),
    Math.floor(Math.min(MAX_CHUNK_AREA / widthDevice, MAX_CHUNK_HEIGHT) / scale)
  );
  const out: RenderedPage[] = [];
  let pageIndex = 0;
  while (pageIndex < pages.length) {
    // Group whole pages into one render pass while they fit the canvas budget.
    const chunkTop = pages[pageIndex][0];
    let last = pageIndex;
    while (last + 1 < pages.length && pages[last + 1][1] - chunkTop <= maxChunkCss) last++;
    const chunkHeight = Math.max(1, Math.ceil(pages[last][1] - chunkTop));

    const chunk = await html2canvas(container, {
      scale,
      useCORS: true,
      allowTaint: false,
      backgroundColor: '#ffffff',
      // html2canvas adds x/y to the element's own position: they are offsets *within* the content.
      x: 0,
      y: chunkTop,
      width: widthPx,
      height: chunkHeight,
      logging: false,
      // Only the document needs cloning, not the rest of the site.
      ignoreElements: (el) => el.parentElement === document.body && el !== root,
    });
    if (chunk.width === 0 || chunk.height === 0) throw new Error('Failed to render document content.');
    const ratio = chunk.height / chunkHeight;

    for (let i = pageIndex; i <= last; i++) {
      const [top, bottom] = pages[i];
      const sliceTop = Math.round((top - chunkTop) * ratio);
      const sliceHeight = Math.max(1, Math.min(chunk.height - sliceTop, Math.round((bottom - top) * ratio)));
      const slice = document.createElement('canvas');
      slice.width = chunk.width;
      slice.height = sliceHeight;
      const ctx = slice.getContext('2d');
      if (!ctx) throw new Error('Canvas not supported');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(chunk, 0, sliceTop, chunk.width, sliceHeight, 0, 0, chunk.width, sliceHeight);
      out.push({ bytes: await canvasToJpegBytes(slice, PAGE_JPEG_QUALITY), heightCss: sliceHeight / ratio });
      slice.width = slice.height = 0;
    }
    chunk.width = chunk.height = 0;
    pageIndex = last + 1;
  }
  return out;
}
