import { outputName } from './fileNames';
import JSZip from 'jszip';
import { PDFDocument } from 'pdf-lib';
import { canvasToBlob } from './imagesToPdf';
import { isInstalled, prepareFonts, type FontFile, type OfficeFonts } from './officeFonts';
import { chartFrame, drawingFontNames, EMU_PER_PX, layOutGraphics, readGraphicParts, themeFontNames } from './officeGraphics';
import { addCapturedPage, attachHost, delay, drawElement, PictureCache } from './pageCapture';
import { embedBlankFont } from './pdfTextLayer';

/**
 * Word → PDF that looks like the document.
 *
 * 1. The .docx is laid out into pages on this device by the docx-editor
 *    engine: the document's own paper size and margins, headers and footers,
 *    columns, lists, tables, text boxes, footnotes and page breaks.
 * 2. Charts, which that engine leaves out, are drawn first and put in their
 *    place as pictures.
 * 3. The browser draws every page into a picture that fills one PDF page,
 *    with an invisible text layer on top (see pageCapture.ts).
 */

/** Width of a page picture in pixels: about 200 dpi on A4 and Letter. */
const DPI = 200;
const CHART_DPI_SCALE = 3;
const PX_PER_PT = 96 / 72;

/** Rules of the engine's stylesheet that matter on paper. */
const PAGE_CSS = `
a.docx-hyperlink{color:inherit;text-decoration:none}
.docx-page{background:#fff;overflow:hidden}
.docx-drawing-layer{position:absolute;inset:0}
.docx-drawing-layer-behind{z-index:0}
.docx-drawing-layer-front{z-index:2}
.docx-page>.docx-drawing-layer-front[data-docx-hf-front]{z-index:0}
.docx-page>.docx-page-borders[data-docx-z-order="front"]{z-index:2}
.docx-drawing-image-frame{width:100%;height:100%}
.docx-drawing-crop-viewport{position:relative}
.docx-drawing-image{position:absolute;max-width:none;max-height:none;image-orientation:from-image}
.docx-drawing-placeholder{visibility:hidden}
.docx-page [data-docx-form-checkbox]{position:relative;-webkit-text-fill-color:transparent}
.docx-page [data-docx-form-checkbox]::before{content:"";position:absolute;top:50%;left:50%;box-sizing:border-box;width:1em;height:1em;transform:translate(-50%,-50%);border:.0625em solid currentcolor;z-index:1}
.docx-page [data-docx-form-checkbox][data-checked="true"]::after{content:"";position:absolute;top:50%;left:50%;width:1em;height:1em;transform:translate(-50%,-50%);z-index:1;background:linear-gradient(to top right,transparent 44%,currentcolor 46%,currentcolor 54%,transparent 56%),linear-gradient(to top left,transparent 44%,currentcolor 46%,currentcolor 54%,transparent 56%)}
`;

export async function renderDocxToPdf(
  file: File,
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  const source = await file.arrayBuffer();
  const zip = await JSZip.loadAsync(source);
  if (!zip.file('word/document.xml') && !Object.keys(zip.files).some((name) => /^word\/document\d*\.xml$/.test(name))) {
    throw new Error('This is not a Word document.');
  }
  const [core, painter, layoutLib] = await Promise.all([
    import('@docx-editor.dev/core/export'),
    import('@docx-editor.dev/core/output'),
    import('@docx-editor.dev/core/layout'),
  ]);

  const fonts = await prepareDocumentFonts(zip);
  const pictures = new PictureCache();
  let host: HTMLElement | null = null;
  let session: Extract<ReturnType<typeof core.openDocumentForExport>, { ok: true }>['session'] | null = null;
  try {
    const bytes = (await chartsToPictures(zip, fonts, pictures)) ?? new Uint8Array(source);

    // Text is measured with the same fonts the browser draws it with, so lines break where they should.
    const measurer = layoutLib.tryCreateCanvasMeasurer({
      scale: PX_PER_PT,
      context: document.createElement('canvas').getContext('2d'),
    });
    if (!measurer) throw new Error('Canvas not supported');
    const decoder = core.createNodeImageDecodePort();
    const opened = core.openDocumentForExport(bytes, {
      // Tracked changes appear as accepted, without markup.
      displayMode: 'proposed',
      measurer,
      producer: 'canvas-measurer',
      imageDecodePort: {
        decode: decoder.decode,
        convertPreserved: async (data, mime, limits, signal) =>
          mime === 'image/tiff' ? (decoder.convertPreserved?.(data, mime, limits, signal) ?? null) : metafileToPng(data),
      },
    });
    if (!opened.ok) throw new Error(`The document could not be read (${opened.reason}).`);
    session = opened.session;
    const open = session;
    const layout = await open.layout();
    const total = layout.pages.length;
    if (total === 0) throw new Error('The document is empty.');
    onProgress?.(0, total);

    const imageUrlPort: NonNullable<Parameters<typeof painter.paintSemanticLayout>[2]>['imageUrlPort'] = {
      create(handle, mime) {
        const key = `${handle.contentId} ${mime}`;
        let url = pictures.urls.get(key);
        if (!url) {
          // The session hands out bytes per drawing; the handle is the only part of it that is read.
          const drawing = { resource: { kind: 'ready', validatedHandle: handle, contentId: handle.contentId } };
          const data = open.validatedImageBytes(drawing as unknown as Parameters<typeof open.validatedImageBytes>[0]);
          if (!data) throw new Error('Picture unavailable');
          url = URL.createObjectURL(new Blob([data as BlobPart], { type: mime }));
          pictures.urls.set(key, url);
        }
        return url;
      },
      // Pictures come back on later pages (a logo in the header), so they are kept until the end.
      revoke: () => undefined,
    };

    host = attachHost(2000, 2000);
    const root = host.shadowRoot!;
    const style = document.createElement('style');
    style.textContent = PAGE_CSS;
    const container = document.createElement('div');
    root.append(style, container);

    const pdf = await PDFDocument.create();
    pdf.setTitle(file.name.replace(/\.[^/.]+$/, ''));
    const textFont = embedBlankFont(pdf);
    for (let i = 0; i < total; i++) {
      const page = layout.pages[i];
      painter.paintSemanticLayout(container, layout, {
        scale: PX_PER_PT,
        materialize: new Set([page.index]),
        imageUrlPort,
        changeBars: 'none',
        fieldShading: 'never',
        shadeFormFields: false,
      });
      const element = container.querySelector<HTMLElement>(`[data-page-index="${page.index}"]`);
      if (!element) throw new Error(`Page ${i + 1} could not be drawn.`);
      element.style.left = '0px';
      element.style.top = '0px';
      const width = page.box.width * PX_PER_PT;
      const height = page.box.height * PX_PER_PT;
      await addCapturedPage(pdf, textFont, element, {
        width,
        height,
        targetWidth: (width / 96) * DPI,
        fonts,
        pictures,
        css: PAGE_CSS + adoptedCss(root),
      });
      onProgress?.(i + 1, total);
      // Let the progress text update.
      await delay(0);
    }
    const out = await pdf.save();
    return new File([out as BlobPart], outputName(file.name, 'converted', 'pdf'), { type: 'application/pdf' });
  } finally {
    session?.dispose();
    host?.remove();
    pictures.dispose();
    fonts.dispose();
  }
}

/** The engine adds its text rules to the page as a constructed stylesheet, or a <style> where those don't exist. */
function adoptedCss(root: ShadowRoot): string {
  const sheets = (root.adoptedStyleSheets ?? []).flatMap((sheet) => Array.from(sheet.cssRules, (rule) => rule.cssText));
  const inline = Array.from(root.querySelectorAll('style[data-docx-painted-text]'), (style) => style.textContent ?? '');
  return [...sheets, ...inline].join('\n');
}

/** Old Windows drawings (EMF and WMF), which browsers can't show. */
async function metafileToPng(data: Uint8Array): Promise<{ bytes: Uint8Array; mime: 'image/png' } | null> {
  const { convertMetafileToDataUrl } = await import('emf-converter');
  const url = await convertMetafileToDataUrl(data.slice().buffer as ArrayBuffer, {
    dpiScale: 4,
    maxWidth: 2048,
    maxHeight: 2048,
  });
  if (!url?.startsWith('data:image/png;base64,')) return null;
  const binary = atob(url.slice(url.indexOf(',') + 1));
  return { bytes: Uint8Array.from(binary, (c) => c.charCodeAt(0)), mime: 'image/png' };
}

/* ------------------------------------------------------------------ */
/* Fonts                                                               */
/* ------------------------------------------------------------------ */

async function prepareDocumentFonts(zip: JSZip): Promise<OfficeFonts> {
  // Calibri is what text without any font setting falls back to.
  const names = new Set<string>(['Calibri']);
  for (const entry of Object.values(zip.files)) {
    const { name } = entry;
    if (/^word\/theme\/[^/]+\.xml$/.test(name)) {
      themeFontNames(await entry.async('string')).forEach((font) => names.add(font));
    } else if (/^word\/(document\d*|styles|numbering|header\d*|footer\d*|footnotes|endnotes)\.xml$/.test(name)) {
      const xml = await entry.async('string');
      for (const match of xml.matchAll(/\bw:(?:ascii|hAnsi)="([^"]+)"/g)) names.add(match[1].replace(/&amp;/g, '&').trim());
      drawingFontNames(xml).forEach((font) => names.add(font));
    } else if (/^word\/(charts|diagrams)\/[^/]+\.xml$/.test(name)) {
      drawingFontNames(await entry.async('string')).forEach((font) => names.add(font));
    }
  }
  names.delete('');
  const embedded = await readEmbeddedFonts(zip, names);
  return prepareFonts(names, embedded);
}

/** Fonts saved inside the document. Word scrambles their first 32 bytes with a key from the font table. */
async function readEmbeddedFonts(zip: JSZip, used: Set<string>): Promise<FontFile[]> {
  const table = await zip.file('word/fontTable.xml')?.async('string');
  const links = await zip.file('word/_rels/fontTable.xml.rels')?.async('string');
  if (!table || !links) return [];
  const targets = new Map(relationships(links).map((link) => [link.id, link.target]));
  const doc = new DOMParser().parseFromString(table, 'application/xml');
  const files: FontFile[] = [];
  for (const font of Array.from(doc.getElementsByTagName('w:font'))) {
    const family = font.getAttribute('w:name') ?? '';
    if (!used.has(family) || isInstalled(family)) continue;
    for (const [tag, weight, style] of [
      ['w:embedRegular', '400', 'normal'],
      ['w:embedBold', '700', 'normal'],
      ['w:embedItalic', '400', 'italic'],
      ['w:embedBoldItalic', '700', 'italic'],
    ]) {
      const node = font.getElementsByTagName(tag)[0];
      const target = targets.get(node?.getAttribute('r:id') ?? '');
      const data = target && (await zip.file(partPath('word', target))?.async('uint8array'));
      if (!data) continue;
      const key = (node.getAttribute('w:fontKey') ?? '').replace(/[^0-9a-f]/gi, '');
      if (key.length === 32) {
        const bytes = key.match(/../g)!.map((pair) => parseInt(pair, 16));
        for (let i = 0; i < 32 && i < data.length; i++) data[i] ^= bytes[15 - (i % 16)];
      }
      files.push({ family, weight, style, format: 'truetype', bytes: data.slice().buffer as ArrayBuffer });
    }
  }
  return files;
}

/* ------------------------------------------------------------------ */
/* Charts                                                              */
/* ------------------------------------------------------------------ */

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_C = 'http://schemas.openxmlformats.org/drawingml/2006/chart';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_PIC = 'http://schemas.openxmlformats.org/drawingml/2006/picture';

interface Link {
  id: string;
  target: string;
}

function relationships(xml: string): Link[] {
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  return Array.from(doc.getElementsByTagName('Relationship'), (node) => ({
    id: node.getAttribute('Id') ?? '',
    target: node.getAttribute('Target') ?? '',
  }));
}

const partPath = (folder: string, target: string) => (target.startsWith('/') ? target.slice(1) : `${folder}/${target}`);

/** Swap every chart for a picture of it. Returns null when the document has none. */
async function chartsToPictures(zip: JSZip, fonts: OfficeFonts, pictures: PictureCache): Promise<Uint8Array | null> {
  let count = 0;
  let parts: Awaited<ReturnType<typeof readGraphicParts>> | null = null;
  for (const path of Object.keys(zip.files)) {
    const name = path.match(/^word\/((?:document|header|footer|footnotes|endnotes)\d*\.xml)$/)?.[1];
    if (!name) continue;
    const xml = await zip.file(path)!.async('string');
    if (!xml.includes(NS_C)) continue;
    const relsPath = `word/_rels/${name}.rels`;
    const links = await zip.file(relsPath)?.async('string');
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (!links || doc.getElementsByTagName('parsererror').length) continue;

    let added = '';
    for (const chart of Array.from(doc.getElementsByTagNameNS(NS_C, 'chart'))) {
      const id = chart.getAttributeNS(NS_R, 'id');
      const graphic = chart.closest('graphic');
      const holder = graphic?.parentElement;
      const extent = holder && Array.from(holder.children).find((child) => child.localName === 'extent');
      const cx = Number(extent?.getAttribute('cx'));
      const cy = Number(extent?.getAttribute('cy'));
      if (!id || !graphic || !(cx > 0) || !(cy > 0)) continue;
      try {
        parts ??= await readGraphicParts(zip, 'word');
        const width = cx / EMU_PER_PX;
        const height = cy / EMU_PER_PX;
        const page = { width, height, shapes: chartFrame(id, width, height), rels: links };
        const drawn = await layOutGraphics(page, parts, fonts, pictures);
        let png: Blob;
        try {
          const options = { width, height, targetWidth: width * CHART_DPI_SCALE, fonts, pictures };
          const canvas = await drawElement(drawn.element, options);
          png = await canvasToBlob(canvas, 'image/png');
          canvas.width = canvas.height = 0;
        } finally {
          drawn.dispose();
        }
        count++;
        zip.file(`word/media/ttchart${count}.png`, await png.arrayBuffer());
        added +=
          `<Relationship Id="ttChart${count}" Type="${NS_R}/image" Target="media/ttchart${count}.png"/>`;
        const picture = new DOMParser().parseFromString(chartPicture(`ttChart${count}`, cx, cy), 'application/xml');
        graphic.replaceWith(doc.importNode(picture.documentElement, true));
      } catch (error) {
        console.warn('A chart could not be drawn:', error);
      }
    }
    if (added) {
      zip.file(path, new XMLSerializer().serializeToString(doc));
      zip.file(relsPath, links.replace(/<\/Relationships>\s*$/, `${added}</Relationships>`));
    }
  }
  if (!count) return null;
  const types = await zip.file('[Content_Types].xml')!.async('string');
  if (!/Extension="png"/i.test(types)) {
    zip.file('[Content_Types].xml', types.replace(/(<Types\b[^>]*>)/, '$1<Default Extension="png" ContentType="image/png"/>'));
  }
  return zip.generateAsync({ type: 'uint8array' });
}

const chartPicture = (relationshipId: string, cx: number, cy: number) =>
  `<a:graphic xmlns:a="${NS_A}"><a:graphicData uri="${NS_PIC}"><pic:pic xmlns:pic="${NS_PIC}">` +
  '<pic:nvPicPr><pic:cNvPr id="0" name="Chart"/><pic:cNvPicPr/></pic:nvPicPr>' +
  `<pic:blipFill><a:blip xmlns:r="${NS_R}" r:embed="${relationshipId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
  `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>` +
  '</pic:pic></a:graphicData></a:graphic>';
