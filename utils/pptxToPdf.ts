import { outputName } from './fileNames';
import type { PptxFiles, PresentationData, SlideHandle } from '@aiden0z/pptx-renderer';
import { PDFDocument, PDFRef } from 'pdf-lib';
import { isSymbolFont, prepareSlideFonts, type OfficeFonts } from './officeFonts';
import { addCapturedPage, attachHost, delay, PictureCache, settle } from './pageCapture';
import { embedBlankFont } from './pdfTextLayer';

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
/** One slide is never allowed to hold up the rest for longer than this. */
const SLIDE_TIMEOUT_MS = 15_000;

/** Files are opened by their owner on their own device, so be generous (embedded videos can be huge). */
const ZIP_LIMITS = {
  maxEntries: 20_000,
  maxEntryUncompressedBytes: 512 * 1024 * 1024,
  maxTotalUncompressedBytes: 2048 * 1024 * 1024,
  maxMediaBytes: 2048 * 1024 * 1024,
  maxConcurrency: 8,
};

export type Renderer = typeof import('@aiden0z/pptx-renderer');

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
    return new File([bytes as BlobPart], outputName(file.name, 'converted', 'pdf'), { type: 'application/pdf' });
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

/** Text keeps its saved size instead of being shrunk to fit its box. */
export const keepTextSize = (xml: string) =>
  xml
    .replace(/<a:spAutoFit\s*\/>|<a:spAutoFit\s*>\s*<\/a:spAutoFit>/g, '<a:noAutofit/>')
    .replace(/<a:normAutofit\s*\/>|<a:normAutofit\s*>\s*<\/a:normAutofit>/g, '<a:noAutofit/>');

/**
 * Spell out two things PowerPoint does that the renderer doesn't:
 * - Text keeps its saved size. The renderer shrinks text to fit its box
 *   whenever autofit is on, but PowerPoint stores the scale it wants.
 * - A placeholder takes its outline and fill from the slide layout.
 */
function normalizeSlides(files: PptxFiles): void {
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
  fonts: OfficeFonts,
  pictures: PictureCache
): Promise<void> {
  const { width, height } = presentation;
  const slide = await layOutSlide(renderer, presentation, index, fonts, pictures);
  try {
    await addCapturedPage(pdf, textFont, slide.element, { width, height, targetWidth: TARGET_WIDTH_PX, fonts, pictures });
  } finally {
    slide.dispose();
  }
}

export interface LaidOutSlide {
  /** In the document (off-screen) until dispose is called. */
  element: HTMLElement;
  dispose(): void;
}

/** Lay out one slide off-screen. Also used for the charts and shapes of Word and Excel files. */
export async function layOutSlide(
  renderer: Renderer,
  presentation: PresentationData,
  index: number,
  fonts: OfficeFonts,
  pictures: PictureCache
): Promise<LaidOutSlide> {
  const host = attachHost(presentation.width, presentation.height);
  const charts: ChartSet = new Set();
  let handle: SlideHandle | null = null;
  const dispose = () => {
    handle?.dispose();
    host.remove();
  };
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
    return { element: slide, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}

/** Private-use and Latin codes that Wingdings shows as bullets, for devices without it. */
const WINGDINGS: Record<string, string> = {
  '§': '▪', '': '▪', 'ü': '✓', '': '✓', 'Ø': '➢', '': '➢', 'v': '❖', '': '❖',
  'q': '❑', '': '❑', 'l': '●', '': '●', 'n': '■', '': '■', 'à': '→', '': '→',
};

const isParagraph = (el: HTMLElement) => el.style.lineBreak !== '';

/** Small corrections that bring the renderer's text layout in line with PowerPoint's. */
function matchPowerPointLayout(slide: HTMLElement, fonts: OfficeFonts): void {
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
