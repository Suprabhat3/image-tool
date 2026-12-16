import type { PptxFiles, PresentationData, SlideHandle } from '@aiden0z/pptx-renderer';
import { PDFDocument, PDFRef } from 'pdf-lib';
import { canvasToJpegBytes, loadSvgImage, supportsBrowserRendering } from './htmlToPdf';
import { canvasToBlob, decodeImage } from './imagesToPdf';
import { addLinks, drawTextLayer, embedBlankFont, type LinkBox, type TextRunBox } from './pdfTextLayer';
import { isSymbolFont, prepareSlideFonts, type SlideFonts } from './pptxFonts';

/**
 * PowerPoint → PDF that looks like the slides.
 *
 * 1. The .pptx is read on this device and each slide is laid out as HTML/SVG
 *    (backgrounds, shapes, pictures, tables, charts) by pptx-renderer.
 * 2. The browser draws that into a picture at print quality.
 * 3. Each picture fills one PDF page of exactly the slide's size, with an
 *    invisible text layer on top so words can still be selected and searched.
 *
 * Nothing is uploaded, and pictures a deck links to on the web are not fetched.
 */

/** Width of a page picture in pixels: about 190 dpi on a widescreen slide. */
const TARGET_WIDTH_PX = 2560;
/** Stay under Safari's canvas limit of about 16.7 million pixels. */
const MAX_AREA_PX = 12_000_000;
const JPEG_QUALITY = 0.9;
/** Pictures larger than this are shrunk first; more detail wouldn't be visible. */
const MAX_PICTURE_PX = 2800;
/** One slide is never allowed to hold up the rest for longer than this. */
const SLIDE_TIMEOUT_MS = 15_000;
const PT_PER_PX = 72 / 96;

/** Files are opened by their owner on their own device, so be generous (embedded videos can be huge). */
const ZIP_LIMITS = {
  maxEntries: 20_000,
  maxEntryUncompressedBytes: 512 * 1024 * 1024,
  maxTotalUncompressedBytes: 2048 * 1024 * 1024,
  maxMediaBytes: 2048 * 1024 * 1024,
  maxConcurrency: 8,
};

type Renderer = typeof import('@aiden0z/pptx-renderer');

export async function renderPptxToPdf(
  file: File,
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  const renderer = await import('@aiden0z/pptx-renderer');
  const files = await renderer.parseZipLazyMedia(await file.arrayBuffer(), ZIP_LIMITS);
  normalizeSlides(files);
  const presentation = renderer.buildPresentation(files, { lazySlides: true });
  const total = presentation.slides.length;
  if (total === 0) throw new Error('No slides found in the presentation.');
  onProgress?.(0, total);

  const fonts = await prepareSlideFonts(presentation, files);
  const pictures = new PictureCache();
  try {
    const pdf = await PDFDocument.create();
    pdf.setTitle(file.name.replace(/\.[^/.]+$/, ''));
    const textFont = embedBlankFont(pdf);
    for (let i = 0; i < total; i++) {
      await addSlide(pdf, textFont, renderer, presentation, i, fonts, pictures);
      onProgress?.(i + 1, total);
    }
    const bytes = await pdf.save();
    return new File([bytes as BlobPart], file.name.replace(/\.[^/.]+$/, '') + '.pdf', { type: 'application/pdf' });
  } finally {
    pictures.dispose();
    fonts.dispose();
  }
}

/* ------------------------------------------------------------------ */
/* Preparing the file                                                  */
/* ------------------------------------------------------------------ */

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const FILLS = ['noFill', 'solidFill', 'gradFill', 'pattFill', 'blipFill', 'grpFill'];

const childNamed = (parent: Element | null | undefined, ...names: string[]) =>
  parent ? (Array.from(parent.children).find((child) => names.includes(child.localName)) ?? null) : null;

/**
 * Spell out two things PowerPoint does that the renderer doesn't:
 * - Text keeps its saved size. The renderer shrinks text to fit its box
 *   whenever autofit is on, but PowerPoint stores the scale it wants.
 * - A placeholder takes its outline and fill from the slide layout.
 */
function normalizeSlides(files: PptxFiles): void {
  const keepTextSize = (xml: string) =>
    xml
      .replace(/<a:spAutoFit\s*\/>|<a:spAutoFit\s*>\s*<\/a:spAutoFit>/g, '<a:noAutofit/>')
      .replace(/<a:normAutofit\s*\/>|<a:normAutofit\s*>\s*<\/a:normAutofit>/g, '<a:noAutofit/>');
  for (const part of [files.slideMasters, files.slideLayouts, files.slides]) {
    for (const [path, xml] of part) part.set(path, keepTextSize(xml));
  }

  const layouts = new Map<string, Element[]>();
  const layoutPlaceholders = (name: string) => {
    let found = layouts.get(name);
    if (!found) {
      const xml = [...files.slideLayouts].find(([path]) => path.endsWith(`/${name}`))?.[1];
      found = xml ? placeholderShapes(new DOMParser().parseFromString(xml, 'application/xml')) : [];
      layouts.set(name, found);
    }
    return found;
  };

  for (const [path, xml] of files.slides) {
    const slideName = path.split('/').pop();
    const rels = [...files.slideRels].find(([rel]) => rel.endsWith(`/${slideName}.rels`) || rel.endsWith(`/${slideName}`))?.[1];
    const layoutName = rels?.match(/Target="[^"]*\/(slideLayout\d+\.xml)"/)?.[1];
    if (!layoutName) continue;
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) continue;
    let changed = false;
    for (const shape of placeholderShapes(doc)) {
      const source = matchPlaceholder(shape, layoutPlaceholders(layoutName));
      if (source && inheritLook(shape, source)) changed = true;
    }
    if (changed) files.slides.set(path, new XMLSerializer().serializeToString(doc));
  }
}

function placeholderShapes(doc: Document): Element[] {
  return Array.from(doc.getElementsByTagNameNS(NS_P, 'ph'))
    .map((ph) => ph.closest('sp, pic') ?? ph.parentElement?.parentElement?.parentElement ?? null)
    .filter((shape): shape is Element => !!shape);
}

function matchPlaceholder(shape: Element, candidates: Element[]): Element | undefined {
  const ph = (el: Element) => el.getElementsByTagNameNS(NS_P, 'ph')[0];
  const type = (el: Element) => (ph(el).getAttribute('type') ?? 'body').replace('ctrTitle', 'title');
  const idx = ph(shape).getAttribute('idx');
  return (
    (idx ? candidates.find((c) => ph(c).getAttribute('idx') === idx) : undefined) ??
    candidates.find((c) => type(c) === type(shape) && (!idx || type(shape) === 'title'))
  );
}

function inheritLook(shape: Element, source: Element): boolean {
  const own = childNamed(shape, 'spPr');
  const base = childNamed(source, 'spPr');
  if (!own || !base) return false;
  let changed = false;
  const fill = childNamed(base, ...FILLS);
  // A picture fill points at a file of the layout, which the slide can't look up.
  if (fill && fill.localName !== 'blipFill' && !childNamed(own, ...FILLS)) {
    const geometry = childNamed(own, 'prstGeom', 'custGeom') ?? childNamed(own, 'xfrm');
    own.insertBefore(own.ownerDocument.importNode(fill, true), geometry ? geometry.nextSibling : own.firstChild);
    changed = true;
  }
  const line = childNamed(base, 'ln');
  if (line && !childNamed(own, 'ln')) {
    const before = childNamed(own, ...FILLS) ?? childNamed(own, 'prstGeom', 'custGeom') ?? childNamed(own, 'xfrm');
    own.insertBefore(own.ownerDocument.importNode(line, true), before ? before.nextSibling : own.firstChild);
    // The outline needs a shape to follow.
    if (!childNamed(own, 'prstGeom', 'custGeom')) {
      const geometry = own.ownerDocument.createElementNS(NS_A, 'a:prstGeom');
      geometry.setAttribute('prst', 'rect');
      const xfrm = childNamed(own, 'xfrm');
      own.insertBefore(geometry, xfrm ? xfrm.nextSibling : own.firstChild);
    }
    changed = true;
  }
  return changed;
}

/* ------------------------------------------------------------------ */
/* One slide                                                           */
/* ------------------------------------------------------------------ */

async function addSlide(
  pdf: PDFDocument,
  textFont: PDFRef,
  renderer: Renderer,
  presentation: PresentationData,
  index: number,
  fonts: SlideFonts,
  pictures: PictureCache
): Promise<void> {
  const { width, height } = presentation;
  const host = attachHost(width, height);
  const charts: ChartSet = new Set();
  let handle: SlideHandle | null = null;
  try {
    handle = renderer.renderSlide(presentation, presentation.slides[index], {
      externalMedia: 'block',
      mediaUrlCache: pictures.urls,
      chartInstances: charts,
      // Fonts in the file are unpacked by prepareSlideFonts: the renderer gives up after 250 ms.
      embeddedFontLimits: { maxFaces: 0 },
      pdfjs: {
        moduleUrl: new URL('pdfjs-dist/build/pdf.min.mjs', import.meta.url).toString(),
        workerUrl: new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString(),
      },
      onNodeError: (id, error) => console.warn(`Slide ${index + 1}: item ${id} could not be drawn.`, error),
    });
    const slide = handle.element;
    host.shadowRoot!.append(slide);
    await Promise.race([handle.ready, delay(SLIDE_TIMEOUT_MS)]);
    await settle();
    matchPowerPointLayout(slide, fonts);
    await flattenCanvases(slide, charts);
    await settle();

    const { runs, links } = readText(slide);
    const scale = Math.min(TARGET_WIDTH_PX / width, Math.sqrt(MAX_AREA_PX / (width * height)));
    const jpeg = await drawSlide(slide, width, height, scale, fonts, pictures);

    const page = pdf.addPage([width * PT_PER_PX, height * PT_PER_PX]);
    const image = await pdf.embedJpg(jpeg);
    page.drawImage(image, { x: 0, y: 0, width: page.getWidth(), height: page.getHeight() });
    drawTextLayer(page, textFont, runs);
    addLinks(page, links);
  } finally {
    handle?.dispose();
    host.remove();
  }
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Let layout finish. Frames don't tick in a background tab, so never wait on them alone. */
async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await Promise.race([new Promise<void>((resolve) => requestAnimationFrame(() => resolve())), delay(50)]);
  }
}

/** Off-screen stage. The shadow root keeps the site's own CSS away from the slide. */
function attachHost(width: number, height: number): HTMLElement {
  const host = document.createElement('div');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText =
    `all:initial;display:block;position:fixed;left:0;top:0;width:${width}px;height:${height}px;` +
    'overflow:hidden;opacity:0;pointer-events:none;z-index:-1;';
  host.attachShadow({ mode: 'open' });
  document.body.append(host);
  return host;
}

/** Private-use and Latin codes that Wingdings shows as bullets, for devices without it. */
const WINGDINGS: Record<string, string> = {
  '§': '▪', '': '▪', 'ü': '✓', '': '✓', 'Ø': '➢', '': '➢', 'v': '❖', '': '❖',
  'q': '❑', '': '❑', 'l': '●', '': '●', 'n': '■', '': '■', 'à': '→', '': '→',
};

const isParagraph = (el: HTMLElement) => el.style.lineBreak !== '';

/** Small corrections that bring the renderer's text layout in line with PowerPoint's. */
function matchPowerPointLayout(slide: HTMLElement, fonts: SlideFonts): void {
  for (const el of Array.from(slide.querySelectorAll<HTMLElement>('div, span, td'))) {
    const { style } = el;
    // PowerPoint lets text run past its box and tables grow past their frame.
    if (style.display === 'flex' && style.flexDirection === 'column') {
      style.overflow = 'visible';
    } else if (el.firstElementChild?.localName === 'table' || el.localName === 'td') {
      style.overflow = 'visible';
    }
    // Items that failed to draw get a red dashed box; leave them out instead.
    if (style.borderStyle === 'dashed' && style.borderColor === 'rgb(255, 68, 68)') {
      el.remove();
      continue;
    }
    if (style.whiteSpace === 'pre' && el.textContent?.includes('\t')) style.whiteSpace = 'pre-wrap';
    if (isSymbolFont(style.fontFamily.replace(/^["']/, ''))) {
      const family = style.fontFamily.split(',')[0].replace(/["']/g, '').trim();
      if (/^wingdings$/i.test(family) && !fonts.has(family) && el.childElementCount === 0) {
        el.textContent = (el.textContent ?? '').replace(/\S/g, (c) => WINGDINGS[c] ?? c);
        style.fontFamily = 'sans-serif';
      }
    }
    if (isParagraph(el)) {
      // "anywhere" would split words in the middle.
      if (style.lineBreak === 'anywhere') style.lineBreak = 'auto';
      // Table text uses normal line spacing.
      if (style.lineHeight === '1' && el.closest('td')) style.lineHeight = '1.2';
      // Each line is as tall as its own text, not as the paragraph's first word.
      const sizes = Array.from(el.children)
        .map((child) => parseFloat((child as HTMLElement).style?.fontSize ?? ''))
        .filter((size) => size > 0);
      const own = parseFloat(style.fontSize);
      if (sizes.length && Math.min(...sizes) < own) style.fontSize = `${Math.min(...sizes)}pt`;
    }
  }
}

type ChartSet = NonNullable<NonNullable<Parameters<Renderer['renderSlide']>[2]>['chartInstances']>;

/** Canvas content doesn't survive being turned into markup, so swap canvases (charts, 3D shapes) for pictures. */
async function flattenCanvases(slide: HTMLElement, charts: ChartSet): Promise<void> {
  const pending: Promise<unknown>[] = [];
  const replace = (canvas: HTMLCanvasElement, src: string) => {
    const img = document.createElement('img');
    img.style.cssText = canvas.style.cssText;
    if (!canvas.style.width) img.style.width = `${canvas.offsetWidth}px`;
    if (!canvas.style.height) img.style.height = `${canvas.offsetHeight}px`;
    img.src = src;
    canvas.replaceWith(img);
    pending.push(img.decode().catch(() => undefined));
  };
  for (const chart of charts) {
    const canvases = chart.getDom()?.querySelectorAll('canvas');
    if (!canvases?.length) continue;
    // Redrawn at print resolution rather than copied from the screen.
    const src = chart.getDataURL({ type: 'png', pixelRatio: 3 });
    canvases.forEach((canvas, i) => (i === 0 ? replace(canvas, src) : canvas.remove()));
  }
  slide.querySelectorAll('canvas').forEach((canvas) => {
    try {
      if (canvas.width && canvas.height) replace(canvas, canvas.toDataURL('image/png'));
    } catch {
      /* unreadable canvas: leave it out */
    }
  });
  // A video shows its cover picture.
  slide.querySelectorAll('video').forEach((video) => {
    if (!video.poster) return;
    const img = document.createElement('img');
    img.style.cssText = `${video.style.cssText};width:${video.offsetWidth}px;height:${video.offsetHeight}px`;
    img.src = video.poster;
    video.replaceWith(img);
  });
  await Promise.all(pending);
}

/** Where every word and web link sits on the slide, in PDF points. */
function readText(slide: HTMLElement): { runs: TextRunBox[]; links: LinkBox[] } {
  const origin = slide.getBoundingClientRect();
  const toPage = (r: DOMRect) => ({
    x: (r.left - origin.left) * PT_PER_PX,
    y: (r.top - origin.top) * PT_PER_PX,
    width: r.width * PT_PER_PX,
    height: r.height * PT_PER_PX,
  });
  const onSlide = (r: DOMRect) =>
    r.width > 0 && r.height > 0 && r.right > origin.left && r.left < origin.right && r.bottom > origin.top && r.top < origin.bottom;

  const runs: TextRunBox[] = [];
  const range = document.createRange();
  const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? '';
    for (const match of text.matchAll(/\S+/g)) {
      range.setStart(node, match.index);
      range.setEnd(node, match.index + match[0].length);
      const rect = range.getBoundingClientRect();
      if (onSlide(rect)) runs.push({ text: match[0], ...toPage(rect) });
    }
  }
  const links: LinkBox[] = [];
  slide.querySelectorAll<HTMLAnchorElement>('a[href]').forEach((a) => {
    if (!/^(https?|mailto|tel):/i.test(a.href)) return;
    for (const rect of Array.from(a.getClientRects())) if (onSlide(rect)) links.push({ url: a.href, ...toPage(rect) });
  });
  return { runs, links };
}

async function drawSlide(
  slide: HTMLElement,
  width: number,
  height: number,
  scale: number,
  fonts: SlideFonts,
  pictures: PictureCache
): Promise<Uint8Array> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (await supportsBrowserRendering()) {
    const markup = (await pictures.inline(new XMLSerializer().serializeToString(slide)))
      // Control characters are not allowed in XML.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]|&#x?(?:[0-8bcef]|1[0-9a-f]);/gi, '');
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${canvas.width}" height="${canvas.height}" viewBox="0 0 ${width} ${height}">` +
      `<style>${fonts.cssFor(markup)}</style>` +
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
    const drawn = await html2canvas(slide, { scale, width, height, backgroundColor: '#ffffff', logging: false });
    ctx.drawImage(drawn, 0, 0, canvas.width, canvas.height);
  }
  const bytes = await canvasToJpegBytes(canvas, JPEG_QUALITY);
  canvas.width = canvas.height = 0;
  return bytes;
}

const isWebKit = () => /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent);

/* ------------------------------------------------------------------ */
/* Pictures                                                            */
/* ------------------------------------------------------------------ */

/** Pictures from the deck, as data URLs: an SVG can't load blob: addresses. Reused across slides. */
class PictureCache {
  /** Filled by the renderer: file path → blob URL. */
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
