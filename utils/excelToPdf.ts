import { outputName } from './fileNames';
import { PDFDocument } from 'pdf-lib';
import type { Icon } from './excelConditions';
import { kid, SIDES, type CellBorder, type CellFont, type CellStyle, type Side, type StylePatch, type WorkbookStyles } from './excelStyles';
import { baseStyle, columnName, readWorkbook, type Area, type Cell, type Sheet, type Workbook } from './excelWorkbook';
import { PAGE_DIMENSIONS } from './htmlToPdf';
import { prepareFonts, type OfficeFonts } from './officeFonts';
import { drawingFontNames, EMU_PER_PX, layOutGraphics, readGraphicParts, themeFontNames, type GraphicParts } from './officeGraphics';
import { addCapturedPage, attachHost, delay, PictureCache } from './pageCapture';
import { embedBlankFont } from './pdfTextLayer';
import type { PageOrientation, PageSize } from './pdfProcessor';
import type { LaidOutSlide } from './pptxToPdf';

/**
 * Excel → PDF that looks like the printed workbook.
 *
 * 1. The workbook is read on this device (see excelWorkbook.ts).
 * 2. Every visible sheet is cut into pages using its own print settings:
 *    paper, margins, print area, repeated title rows, page breaks, scaling.
 *    A sheet without scaling that is too wide is shrunk to the page's width.
 * 3. Each page is built from its cells, with charts, shapes and pictures on
 *    top, and drawn by the browser (see pageCapture.ts).
 */

export interface ExcelPdfOptions {
  /** "file" follows the print settings saved in the workbook; "custom" uses the paper and direction below. */
  layout: 'file' | 'custom';
  /** In "file" mode: for sheets that don't name a paper size. */
  pageSize: PageSize;
  orientation: PageOrientation;
}

const DPI = 200;
const PX_PER_IN = 96;
const PX_PER_PT = 96 / 72;
/** A sheet is never shrunk further than this to fit the width; below it, columns continue on more pages. */
const MIN_AUTO_SCALE = 0.4;
const SPLIT_SCALE = 0.7;
/** Space left and right of a cell's text, in pixels. */
const CELL_PADDING = 2;
const INDENT = 9;
const LINE_HEIGHT = 1.3;
/** Excel's row for one line of text, compared with the text size. */
const ROW_PER_FONT = 15 / 11;
/** How far left of a page to look for text that runs into it. */
const OVERFLOW_COLUMNS = 25;
/** Room for printed row numbers and column letters, for sheets that ask for them. */
const HEADING_WIDTH = 36;
const HEADING_HEIGHT = 20;

export async function renderExcelToPdf(
  file: File,
  options: ExcelPdfOptions,
  onProgress?: (done: number, total: number) => void
): Promise<File> {
  const workbook = await readWorkbook(file);
  const parts = workbook.zip ? await readGraphicParts(workbook.zip, 'xl') : null;
  const fonts = await prepareFonts(fontNames(workbook, parts));
  const pictures = new PictureCache();
  const host = attachHost(4000, 4000);
  const sheets: SheetView[] = [];
  try {
    for (const sheet of workbook.sheets) {
      const view = new SheetView(sheet, workbook.styles);
      sheets.push(view);
      if (parts) await view.addDrawing(parts, fonts, pictures);
    }
    const pages = sheets.flatMap((view) => planPages(view, options));
    const total = pages.length;
    if (total === 0) throw new Error('The workbook is empty.');
    onProgress?.(0, total);

    const pdf = await PDFDocument.create();
    pdf.setTitle(file.name.replace(/\.[^/.]+$/, ''));
    const textFont = embedBlankFont(pdf);
    let number = 0;
    for (const [i, page] of pages.entries()) {
      const { firstPage } = page.view.sheet.setup;
      number = page.first && firstPage !== undefined ? firstPage : number + 1;
      const element = buildPage(page, { number, total, fileName: file.name });
      host.shadowRoot!.append(element);
      await addCapturedPage(pdf, textFont, element, {
        width: page.width,
        height: page.height,
        targetWidth: (page.width / PX_PER_IN) * DPI,
        fonts,
        pictures,
      });
      element.remove();
      onProgress?.(i + 1, total);
      // Let the progress text update.
      await delay(0);
    }
    const bytes = await pdf.save();
    return new File([bytes as BlobPart], outputName(file.name, 'converted', 'pdf'), { type: 'application/pdf' });
  } finally {
    sheets.forEach((view) => view.dispose());
    host.remove();
    pictures.dispose();
    fonts.dispose();
  }
}

function fontNames(workbook: Workbook, parts: GraphicParts | null): Set<string> {
  const { styles, sheets } = workbook;
  const names = new Set<string>([styles.defaultFont.name]);
  for (const style of styles.cells) names.add(style.font.name);
  for (const patch of styles.patches) if (patch.font?.name) names.add(patch.font.name);
  for (const sheet of sheets) {
    for (const row of sheet.cells.values()) {
      for (const cell of row.values()) for (const run of cell.runs ?? []) if (run.font.name) names.add(run.font.name);
    }
    const { header, footer } = sheet.setup;
    const codes = [header.odd, header.even, header.first, footer.odd, footer.even, footer.first].join('');
    if (codes || sheet.setup.headings) names.add('Calibri');
    for (const match of codes.matchAll(/&"([^",-][^",]*)/g)) names.add(match[1]);
    if (sheet.drawing) drawingFontNames(sheet.drawing.xml).forEach((name) => names.add(name));
  }
  if (parts) {
    themeFontNames(parts.theme).forEach((name) => names.add(name));
    for (const xml of parts.charts.values()) drawingFontNames(xml).forEach((name) => names.add(name));
  }
  names.delete('');
  return names;
}

/* ------------------------------------------------------------------ */
/* Measuring text                                                      */
/* ------------------------------------------------------------------ */

const fontFamily = (name: string) => `"${name.replace(/["\\]/g, '')}", Calibri, Carlito, Arial, sans-serif`;

let measuring: CanvasRenderingContext2D | null = null;

/** Width in pixels at full size. */
function textWidth(text: string, font: CellFont): number {
  measuring ??= document.createElement('canvas').getContext('2d');
  if (!measuring) return text.length * font.size * 0.7;
  measuring.font = `${font.italic ? 'italic ' : ''}${font.bold ? 700 : 400} ${font.size * PX_PER_PT}px ${fontFamily(font.name)}`;
  return measuring.measureText(text).width;
}

/** How many lines the text takes when wrapped at this width. */
function countLines(text: string, font: CellFont, width: number): number {
  let lines = 0;
  for (const paragraph of text.split('\n')) {
    lines++;
    let used = 0;
    for (const word of paragraph.match(/\S+\s*|\s+/g) ?? []) {
      const size = textWidth(word.trimEnd(), font);
      if (used > 0 && used + size > width) {
        lines++;
        used = 0;
      }
      // A word longer than the line is broken.
      if (size > width) lines += Math.floor(size / Math.max(1, width));
      used = (size > width ? size % Math.max(1, width) : used + textWidth(word, font));
    }
  }
  return lines;
}

/* ------------------------------------------------------------------ */
/* A sheet with sizes and finished styles                               */
/* ------------------------------------------------------------------ */

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const overlaps = (a: Box, b: Box) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const WEIGHTS: Record<string, number> = {
  hair: 1, dotted: 2, dashDotDot: 3, dashDot: 4, dashed: 5, thin: 6, mediumDashDotDot: 7, mediumDashDot: 8,
  slantDashDot: 8, mediumDashed: 9, medium: 10, double: 11, thick: 12,
};

class SheetView {
  /** Left edge of every column and top edge of every row so far, in pixels. */
  private readonly lefts = [0];
  private readonly tops = [0];
  private readonly digit: number;
  private readonly looks = new Map<string, CellStyle>();
  private readonly mergeAt = new Map<string, Area>();
  private drawing: (LaidOutSlide & { boxes: Box[] }) | null = null;
  /** Everything there is to print. Null when the sheet is empty. */
  readonly used: Area | null;

  constructor(
    readonly sheet: Sheet,
    private readonly styles: WorkbookStyles
  ) {
    this.digit = Math.max(1, Math.round(textWidth('0', { ...styles.defaultFont, bold: false, italic: false })));
    for (const area of sheet.merges) {
      for (let row = area.top; row <= area.bottom; row++) {
        // A merge over whole columns would be endless.
        if (row - area.top > 5000) break;
        for (let column = area.left; column <= area.right; column++) this.mergeAt.set(`${row},${column}`, area);
      }
    }
    this.used = this.findUsed();
  }

  dispose(): void {
    this.drawing?.dispose();
  }

  /* Sizes ------------------------------------------------------------ */

  left(column: number): number {
    while (this.lefts.length <= column) {
      const index = this.lefts.length - 1;
      this.lefts.push(this.lefts[index] + this.columnWidth(index));
    }
    return this.lefts[column];
  }

  top(row: number): number {
    while (this.tops.length <= row) {
      const index = this.tops.length - 1;
      this.tops.push(this.tops[index] + this.rowHeight(index));
    }
    return this.tops[row];
  }

  private columnWidth(column: number): number {
    const entry = this.sheet.columns.find((c) => column >= c.from && column <= c.to);
    if (entry?.hidden) return 0;
    const width = entry?.width ?? this.sheet.defaultColumnWidth;
    // Excel's standard column: eight digits plus padding, rounded up to a multiple of eight pixels.
    if (width === undefined) return Math.ceil((8 * this.digit + 5) / 8) * 8;
    return Math.trunc(((256 * width + Math.trunc(128 / this.digit)) / 256) * this.digit);
  }

  private rowHeight(row: number): number {
    const entry = this.sheet.rows.get(row);
    if (entry?.hidden || (!entry && this.sheet.hideEmptyRows)) return 0;
    if (entry?.height !== undefined) return entry.height * PX_PER_PT;
    // No saved height: make room for the tallest text, as Excel does when it opens the file.
    let height = this.sheet.defaultRowHeight * PX_PER_PT;
    for (const [column, cell] of this.sheet.cells.get(row) ?? []) {
      if (!cell.text || this.mergeAt.has(`${row},${column}`)) continue;
      const { font, wrap, rotation } = this.look(row, column);
      if (rotation) continue;
      const line = font.size * ROW_PER_FONT * PX_PER_PT;
      const width = this.columnWidth(column) - 2 * CELL_PADDING - 1;
      const lines = wrap && width > 0 ? countLines(cell.text, font, width) : 1;
      height = Math.max(height, Math.ceil(line * lines));
    }
    return Math.min(height, 409 * PX_PER_PT);
  }

  box(area: Area): Box {
    return {
      left: this.left(area.left),
      top: this.top(area.top),
      right: this.left(area.right + 1),
      bottom: this.top(area.bottom + 1),
    };
  }

  /* Contents --------------------------------------------------------- */

  cell(row: number, column: number): Cell | undefined {
    return this.sheet.cells.get(row)?.get(column);
  }

  merge(row: number, column: number): Area | undefined {
    return this.mergeAt.get(`${row},${column}`);
  }

  /** The cell's look with table style, conditional formats and number colours worked in. */
  look(row: number, column: number): CellStyle {
    const key = `${row},${column}`;
    let look = this.looks.get(key);
    if (look) return look;
    const base = baseStyle(this.sheet, this.styles, row, column);
    look = base;

    // A table style sits underneath: the cell's own formatting wins.
    for (const table of this.sheet.tables) {
      const { area } = table;
      if (row < area.top || row > area.bottom || column < area.left || column > area.right) continue;
      for (const patch of table.patch(row, column)) {
        const plainInk = !base.font.color || base.font.color === this.styles.defaultFont.color;
        look = {
          ...look,
          fill: base.fill ?? patch.fill ?? look.fill,
          borders: { ...look.borders, ...defined(patch.borders), ...base.borders },
          font: {
            ...look.font,
            ...patch.font,
            name: base.font.name,
            size: base.font.size,
            bold: base.font.bold || (patch.font?.bold ?? look.font.bold),
            color: plainInk ? (patch.font?.color ?? look.font.color) : base.font.color,
          },
        };
      }
    }
    const cell = this.cell(row, column);
    const ink = cell && formatColor(look.format, cell);
    if (ink) look = { ...look, font: { ...look.font, color: ink } };
    // Conditional formats go on top of everything.
    for (const patch of this.sheet.extras.patches.get(key) ?? []) look = overlay(look, patch);
    this.looks.set(key, look);
    return look;
  }

  private findUsed(): Area | null {
    const area: Area = { top: Infinity, left: Infinity, bottom: -1, right: -1 };
    const include = (part: Area) => {
      area.top = Math.min(area.top, part.top);
      area.left = Math.min(area.left, part.left);
      area.bottom = Math.max(area.bottom, part.bottom);
      area.right = Math.max(area.right, part.right);
    };
    for (const [row, line] of this.sheet.cells) {
      for (const [column, cell] of line) {
        const style = this.styles.cells[cell.style];
        if (!cell.text && !style?.fill && !Object.keys(style?.borders ?? {}).length) continue;
        include(this.merge(row, column) ?? { top: row, bottom: row, left: column, right: column });
      }
    }
    this.sheet.tables.forEach((table) => include(table.area));
    // Excel prints from the first cell, even when the sheet starts further in.
    return area.bottom < 0 ? null : { ...area, top: 0, left: 0 };
  }

  /** Is there anything to see in this part of the sheet? */
  hasContent(area: Area): boolean {
    for (let row = area.top; row <= area.bottom; row++) {
      if (this.top(row + 1) === this.top(row)) continue;
      const line = this.sheet.cells.get(row);
      for (const [column, cell] of line ?? []) {
        if (column > area.right || column < area.left - OVERFLOW_COLUMNS) continue;
        if (cell.text) return true;
        if (column < area.left) continue;
        const { fill, borders } = this.look(row, column);
        if (fill || Object.keys(borders).length) return true;
      }
    }
    const box = this.box(area);
    return !!this.drawing?.boxes.some((item) => overlaps(item, box)) || this.sheet.merges.some((merge) => overlaps(this.box(merge), box) && !!this.cell(merge.top, merge.left)?.text);
  }

  /* Charts, shapes and pictures -------------------------------------- */

  async addDrawing(parts: GraphicParts, fonts: OfficeFonts, pictures: PictureCache): Promise<void> {
    const { drawing } = this.sheet;
    if (!drawing) return;
    const root = new DOMParser().parseFromString(drawing.xml, 'application/xml').documentElement;
    let shapes = '';
    let width = 0;
    let height = 0;
    for (const anchor of Array.from(root.children)) {
      if (!/Anchor$/.test(anchor.localName)) continue;
      if (/^(0|false)$/.test(kid(anchor, 'clientData')?.getAttribute('fPrintsWithSheet') ?? '')) continue;
      const item = drawableOf(anchor);
      const box = this.anchorBox(anchor);
      if (!item || !box || box.right <= box.left || box.bottom <= box.top) continue;
      place(item, box);
      shapes += new XMLSerializer().serializeToString(asSlideItem(item));
      width = Math.max(width, box.right);
      height = Math.max(height, box.bottom);
    }
    if (!shapes) return;
    try {
      const page = { width: Math.ceil(width) + 1, height: Math.ceil(height) + 1, shapes, rels: drawing.rels };
      const slide = await layOutGraphics(page, parts, fonts, pictures);
      const origin = slide.element.getBoundingClientRect();
      const boxes = Array.from(slide.element.children, (child): Box => {
        const rect = child.getBoundingClientRect();
        // Shadows and thick outlines reach a little outside the shape.
        return {
          left: rect.left - origin.left - 8,
          top: rect.top - origin.top - 8,
          right: rect.right - origin.left + 8,
          bottom: rect.bottom - origin.top + 8,
        };
      });
      this.drawing = { ...slide, boxes };
      this.drawingSize = { width, height };
    } catch (error) {
      console.warn(`The charts and pictures of “${this.sheet.name}” could not be drawn:`, error);
    }
  }

  drawingSize: { width: number; height: number } | null = null;

  private anchorBox(anchor: Element): Box | null {
    const emu = (node: Element | null, name: string) => Number(node?.getAttribute(name) ?? 0) / EMU_PER_PX;
    const point = (node: Element | null) => {
      if (!node) return null;
      const value = (name: string) => Number(kid(node, name)?.textContent ?? 0);
      const column = value('col');
      const row = value('row');
      return {
        x: Math.min(this.left(column) + value('colOff') / EMU_PER_PX, this.left(column + 1)),
        y: Math.min(this.top(row) + value('rowOff') / EMU_PER_PX, this.top(row + 1)),
      };
    };
    const extent = kid(anchor, 'ext');
    const from = point(kid(anchor, 'from'));
    const to = point(kid(anchor, 'to'));
    const position = kid(anchor, 'pos');
    const x = from?.x ?? emu(position, 'x');
    const y = from?.y ?? emu(position, 'y');
    if (to) return { left: x, top: y, right: to.x, bottom: to.y };
    return extent ? { left: x, top: y, right: x + emu(extent, 'cx'), bottom: y + emu(extent, 'cy') } : null;
  }

  /** The drawings that show in this part of the sheet, placed for a block that starts at its corner. */
  drawingFor(box: Box, scale: number): HTMLElement | null {
    if (!this.drawing?.boxes.some((item) => overlaps(item, box))) return null;
    const copy = this.drawing.element.cloneNode(true) as HTMLElement;
    Array.from(copy.children).forEach((child, i) => {
      if (!overlaps(this.drawing!.boxes[i], box)) child.remove();
    });
    copy.style.position = 'absolute';
    copy.style.left = '0';
    copy.style.top = '0';
    copy.style.margin = '0';
    copy.style.overflow = 'visible';
    const layer = document.createElement('div');
    layer.style.cssText =
      `position:absolute;left:${-box.left * scale}px;top:${-box.top * scale}px;` +
      `transform-origin:0 0;transform:scale(${scale});width:${copy.style.width};height:${copy.style.height};`;
    layer.append(copy);
    return layer;
  }
}

/** Drop the sides a patch leaves open, so they don't wipe out lines set earlier. */
const defined = (borders: CellStyle['borders'] = {}): CellStyle['borders'] =>
  Object.fromEntries(Object.entries(borders).filter(([, line]) => line));

const overlay = (look: CellStyle, patch: StylePatch): CellStyle => ({
  ...look,
  fill: patch.fill ?? look.fill,
  borders: { ...look.borders, ...defined(patch.borders) },
  font: { ...look.font, ...patch.font },
});

/** The shape, picture or chart of an anchor. Newer kinds that can't be drawn give null. */
function drawableOf(anchor: Element): Element | null {
  const names = ['sp', 'pic', 'cxnSp', 'grpSp', 'graphicFrame'];
  const direct = Array.from(anchor.children).find((child) => names.includes(child.localName));
  if (direct) return direct;
  const choice = kid(kid(anchor, 'AlternateContent'), 'Choice');
  if (!choice || !/^a14$/.test(choice.getAttribute('Requires') ?? '')) return null;
  return Array.from(choice.children).find((child) => names.includes(child.localName)) ?? null;
}

const NS_SHEET_DRAWING = /\/spreadsheetDrawing$/;
const NS_SLIDE = 'http://schemas.openxmlformats.org/presentationml/2006/main';

/** Excel and PowerPoint describe shapes alike, under different names: turn one into the other. */
function asSlideItem(node: Element): Element {
  if (!NS_SHEET_DRAWING.test(node.namespaceURI ?? '')) return node.cloneNode(true) as Element;
  const doc = node.ownerDocument;
  const copy = doc.createElementNS(NS_SLIDE, `p:${node.localName}`);
  for (const { name, value } of Array.from(node.attributes)) if (!name.startsWith('xmlns')) copy.setAttribute(name, value);
  for (const child of Array.from(node.children)) copy.append(asSlideItem(child));
  if (/^nv.+Pr$/.test(node.localName)) copy.append(doc.createElementNS(NS_SLIDE, 'p:nvPr'));
  return copy;
}

/** Write the position an anchor stands for into the shape itself. */
function place(item: Element, box: Box): void {
  const doc = item.ownerDocument;
  const main = 'http://schemas.openxmlformats.org/drawingml/2006/main';
  const holder = item.localName === 'graphicFrame' ? item : kid(item, item.localName === 'grpSp' ? 'grpSpPr' : 'spPr');
  if (!holder) return;
  let frame = kid(holder, 'xfrm');
  if (!frame) {
    frame = doc.createElementNS(main, 'a:xfrm');
    holder.insertBefore(frame, holder.firstChild);
  }
  let { left, top } = box;
  let width = box.right - box.left;
  let height = box.bottom - box.top;
  // For a shape turned on its side, Excel stores the box it takes up on the sheet.
  const turn = ((Number(frame.getAttribute('rot') ?? 0) / 60000) % 180 + 180) % 180;
  if (turn >= 45 && turn < 135) {
    left += (width - height) / 2;
    top += (height - width) / 2;
    [width, height] = [height, width];
  }
  const set = (name: string, values: Record<string, number>) => {
    let node = kid(frame, name);
    if (!node) {
      node = doc.createElementNS(main, `a:${name}`);
      frame.insertBefore(node, name === 'off' ? frame.firstChild : (kid(frame, 'off')?.nextSibling ?? null));
    }
    for (const [key, value] of Object.entries(values)) node.setAttribute(key, String(Math.round(value * EMU_PER_PX)));
  };
  set('off', { x: left, y: top });
  set('ext', { cx: width, cy: height });
}

/* ------------------------------------------------------------------ */
/* Number formats                                                      */
/* ------------------------------------------------------------------ */

const FORMAT_COLORS: Record<string, string> = {
  black: '#000000', blue: '#0000ff', cyan: '#00ffff', green: '#00ff00', magenta: '#ff00ff', red: '#ff0000', white: '#ffffff', yellow: '#ffff00',
};

/** The part of a number format that applies to this value. */
function formatSection(format: string, cell: Cell): string {
  const sections = format.match(/(?:"[^"]*"|\\.|[^;"\\])+/g) ?? [format];
  if (cell.kind !== 'number') return sections[3] ?? '';
  const value = cell.value as number;
  if (value < 0 && sections.length > 1) return sections[1];
  if (value === 0 && sections.length > 2) return sections[2];
  return sections[0];
}

function formatColor(format: string, cell: Cell): string | undefined {
  if (!format.includes('[')) return undefined;
  const name = formatSection(format, cell).match(/\[(black|blue|cyan|green|magenta|red|white|yellow)\]/i)?.[1];
  return name && FORMAT_COLORS[name.toLowerCase()];
}

/** Accounting formats keep the currency sign at the cell's left edge and the number at the right. */
function accountingParts(format: string, cell: Cell): [string, string] | null {
  if (cell.kind !== 'number' || !format.includes('* ')) return null;
  const lead = formatSection(format, cell)
    .split('* ')[0]
    .replace(/\[\$([^\]-]*)[^\]]*\]/g, '$1')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/_./g, '')
    .replace(/["\\]/g, '')
    .trim();
  const text = cell.text.trimStart();
  return lead && text.startsWith(lead) ? [lead, text.slice(lead.length).trimStart()] : null;
}

/* ------------------------------------------------------------------ */
/* Cutting a sheet into pages                                           */
/* ------------------------------------------------------------------ */

interface Page {
  view: SheetView;
  /** Paper size in pixels. */
  width: number;
  height: number;
  scale: number;
  rows: [number, number];
  columns: [number, number];
  titleRows?: [number, number];
  titleColumns?: [number, number];
  /** The first page of its sheet. */
  first: boolean;
  /** Counts from 1 within the sheet. */
  index: number;
}

function planPages(view: SheetView, options: ExcelPdfOptions): Page[] {
  const { sheet, used } = view;
  const { setup } = sheet;
  const own = options.layout === 'file';
  const mm = PAGE_DIMENSIONS[options.pageSize];
  const paper = (own && setup.paper) || { width: mm.width / 25.4, height: mm.height / 25.4 };
  const { margins } = setup;

  const print = (landscape: boolean) => {
    const width = (landscape ? paper.height : paper.width) * PX_PER_IN;
    const height = (landscape ? paper.width : paper.height) * PX_PER_IN;
    return {
      width,
      height,
      innerWidth: Math.max(PX_PER_IN, width - (margins.left + margins.right) * PX_PER_IN - (setup.headings ? HEADING_WIDTH : 0)),
      innerHeight: Math.max(PX_PER_IN, height - (margins.top + margins.bottom) * PX_PER_IN - (setup.headings ? HEADING_HEIGHT : 0)),
    };
  };

  // The printed part has to take in charts and pictures that stick out past the cells.
  let area = used;
  if (view.drawingSize) {
    const { width, height } = view.drawingSize;
    let right = used?.right ?? 0;
    let bottom = used?.bottom ?? 0;
    while (view.left(right + 1) < width && right < 16383) right++;
    while (view.top(bottom + 1) < height && bottom < 1048575) bottom++;
    area = { top: 0, left: 0, right, bottom };
  }
  if (!area) return [];
  const areas = setup.areas.length ? setup.areas : [area];

  const pages: Page[] = [];
  for (const part of areas) {
    const box = view.box(part);
    const width = box.right - box.left;
    const height = box.bottom - box.top;
    if (width <= 0 || height <= 0) continue;

    const upright = print(false);
    const landscape =
      sheet.chartOnly ||
      (own ? (setup.orientation ?? (width > upright.innerWidth ? 'landscape' : 'portrait')) : options.orientation) === 'landscape';
    const size = print(landscape);
    const fitsWidth = size.innerWidth / width;

    let scale: number;
    let wholeWidth = false;
    let wholeHeight = false;
    let breaks = true;
    let mostAcross = Infinity;
    let mostDown = Infinity;
    if (sheet.chartOnly) {
      scale = Math.min(fitsWidth, size.innerHeight / height);
      wholeWidth = wholeHeight = true;
    } else if (own && setup.fit) {
      const across = setup.fitWidth ?? 1;
      const down = setup.fitHeight ?? 1;
      scale = Math.min(1, across > 0 ? fitsWidth * across : 1, down > 0 ? (size.innerHeight * down) / height : 1);
      scale = Math.max(0.1, scale);
      if (across > 0) mostAcross = across;
      if (down > 0) mostDown = down;
      wholeWidth = across === 1;
      wholeHeight = down === 1;
      breaks = false;
    } else if (own && setup.scale && setup.scale !== 100) {
      scale = setup.scale / 100;
    } else if (own && setup.columnBreaks.length) {
      scale = 1;
    } else {
      wholeWidth = fitsWidth >= MIN_AUTO_SCALE;
      scale = wholeWidth ? Math.min(1, fitsWidth) : SPLIT_SCALE;
    }

    const cutColumns = () => wholeWidth
      ? [[part.left, part.right] as [number, number]]
      : split(part.left, part.right, (i) => view.left(i), size.innerWidth / scale, breaks ? setup.columnBreaks : [], setup.titleColumns);
    const cutRows = () => wholeHeight
      ? [[part.top, part.bottom] as [number, number]]
      : split(part.top, part.bottom, (i) => view.top(i), size.innerHeight / scale, breaks ? setup.rowBreaks : [], setup.titleRows);

    let columns = cutColumns();
    let rows = cutRows();
    // Whole rows and columns rarely fill a page exactly, so "fit to 3 pages" can need a bit less.
    const tooMany = () => columns.length > mostAcross || rows.length > mostDown;
    while (tooMany() && scale > 0.1) {
      scale *= 0.97;
      columns = cutColumns();
      rows = cutRows();
    }

    const pairs = setup.acrossFirst
      ? rows.flatMap((r) => columns.map((c) => [r, c]))
      : columns.flatMap((c) => rows.map((r) => [r, c]));
    for (const [r, c] of pairs) {
      const content = { top: r[0], bottom: r[1], left: c[0], right: c[1] };
      if (!view.hasContent(content)) continue;
      pages.push({
        view,
        width: size.width,
        height: size.height,
        scale,
        rows: r,
        columns: c,
        // Title rows repeat on the pages after the one they are on.
        titleRows: setup.titleRows && r[0] > setup.titleRows[1] ? setup.titleRows : undefined,
        titleColumns: setup.titleColumns && c[0] > setup.titleColumns[1] ? setup.titleColumns : undefined,
        first: pages.length === 0,
        index: pages.length + 1,
      });
    }
  }
  return pages;
}

/** Fill pages with whole rows (or columns), starting a new one at every set break. */
function split(
  from: number,
  to: number,
  edge: (index: number) => number,
  limit: number,
  breaks: number[],
  titles?: [number, number]
): [number, number][] {
  const stops = new Set(breaks);
  const titleSize = titles ? edge(titles[1] + 1) - edge(titles[0]) : 0;
  const parts: [number, number][] = [];
  let start = from;
  for (let i = from; i <= to; i++) {
    const room = Math.max(limit / 10, limit - (titles && start > titles[1] ? titleSize : 0));
    if (i > start && (stops.has(i) || edge(i + 1) - edge(start) > room + 0.5)) {
      parts.push([start, i - 1]);
      start = i;
    }
  }
  parts.push([start, to]);
  return parts;
}

/* ------------------------------------------------------------------ */
/* Building a page                                                     */
/* ------------------------------------------------------------------ */

interface PageInfo {
  number: number;
  total: number;
  fileName: string;
}

function buildPage(page: Page, info: PageInfo): HTMLElement {
  const { view, scale } = page;
  const { setup } = view.sheet;
  const element = document.createElement('div');
  element.style.cssText =
    `position:absolute;left:0;top:0;width:${page.width}px;height:${page.height}px;overflow:hidden;background:#ffffff;color:#000000;` +
    'text-align:left;line-height:1.3;';

  const span = (range: [number, number] | undefined, edge: (i: number) => number) => (range ? (edge(range[1] + 1) - edge(range[0])) * scale : 0);
  const left = (i: number) => view.left(i);
  const top = (i: number) => view.top(i);
  const titleWidth = span(page.titleColumns, left);
  const titleHeight = span(page.titleRows, top);
  const gutterX = setup.headings ? HEADING_WIDTH : 0;
  const gutterY = setup.headings ? HEADING_HEIGHT : 0;
  const width = gutterX + titleWidth + span(page.columns, left);
  const height = gutterY + titleHeight + span(page.rows, top);
  const innerWidth = page.width - (setup.margins.left + setup.margins.right) * PX_PER_IN;
  const innerHeight = page.height - (setup.margins.top + setup.margins.bottom) * PX_PER_IN;
  const center = view.sheet.chartOnly;
  const x = setup.margins.left * PX_PER_IN + (setup.centerX || center ? Math.max(0, (innerWidth - width) / 2) : 0);
  const y = setup.margins.top * PX_PER_IN + (setup.centerY || center ? Math.max(0, (innerHeight - height) / 2) : 0);

  const add = (rows: [number, number] | undefined, columns: [number, number] | undefined, dx: number, dy: number) => {
    if (!rows || !columns) return;
    const block = buildBlock(view, { top: rows[0], bottom: rows[1], left: columns[0], right: columns[1] }, scale);
    block.style.left = `${x + gutterX + dx}px`;
    block.style.top = `${y + gutterY + dy}px`;
    element.append(block);
  };
  add(page.rows, page.columns, titleWidth, titleHeight);
  add(page.titleRows, page.columns, titleWidth, 0);
  add(page.rows, page.titleColumns, 0, titleHeight);
  add(page.titleRows, page.titleColumns, 0, 0);

  if (setup.headings) {
    const label = (text: string, dx: number, dy: number, w: number, h: number) => {
      if (w <= 0 || h <= 0) return;
      const tag = document.createElement('div');
      tag.textContent = text;
      tag.style.cssText =
        `position:absolute;box-sizing:border-box;left:${x + dx}px;top:${y + dy}px;width:${w}px;height:${h}px;overflow:hidden;` +
        `display:flex;align-items:center;justify-content:center;border:0.5px solid #9a9a9a;font:${Math.min(13, h * 0.8)}px ${fontFamily('Calibri')};`;
      element.append(tag);
    };
    const letters = (range: [number, number] | undefined, start: number) => {
      for (let c = range?.[0] ?? 0; range && c <= range[1]; c++) {
        label(columnName(c), start + (left(c) - left(range[0])) * scale, 0, (left(c + 1) - left(c)) * scale, gutterY);
      }
    };
    const numbers = (range: [number, number] | undefined, start: number) => {
      for (let r = range?.[0] ?? 0; range && r <= range[1]; r++) {
        label(String(r + 1), 0, start + (top(r) - top(range[0])) * scale, gutterX, (top(r + 1) - top(r)) * scale);
      }
    };
    letters(page.titleColumns, gutterX);
    letters(page.columns, gutterX + titleWidth);
    numbers(page.titleRows, gutterY);
    numbers(page.rows, gutterY + titleHeight);
  }

  const pick = (texts: typeof setup.header) =>
    setup.differentFirst && page.index === 1 ? texts.first : setup.differentOddEven && info.number % 2 === 0 ? texts.even : texts.odd;
  addMarginText(element, pick(setup.header), page, info, 'top');
  addMarginText(element, pick(setup.footer), page, info, 'bottom');
  return element;
}

const LINE_WIDTHS: Record<string, number> = {
  hair: 0.5, medium: 2, mediumDashed: 2, mediumDashDot: 2, mediumDashDotDot: 2, slantDashDot: 2, thick: 3,
};
const DASHES: Record<string, number[]> = {
  hair: [1, 1], dotted: [1, 2], dashed: [4, 2], dashDot: [6, 2, 2, 2], dashDotDot: [6, 2, 2, 2, 2, 2],
  mediumDashed: [8, 3], mediumDashDot: [8, 3, 3, 3], mediumDashDotDot: [8, 3, 3, 3, 3, 3], slantDashDot: [8, 3, 3, 3],
};

function lineMarkup(line: CellBorder, x1: number, y1: number, x2: number, y2: number, scale: number): string {
  const draw = (dx: number, dy: number, width: number) =>
    `<line x1="${x1 + dx}" y1="${y1 + dy}" x2="${x2 + dx}" y2="${y2 + dy}" stroke="${line.color}" stroke-width="${width}"` +
    (DASHES[line.style] ? ` stroke-dasharray="${DASHES[line.style].map((d) => d * scale).join(' ')}"` : ' stroke-linecap="square"') +
    '/>';
  if (line.style === 'double') {
    const gap = Math.max(1, scale);
    const flat = y1 === y2;
    return draw(flat ? 0 : -gap, flat ? -gap : 0, gap * 0.8) + draw(flat ? 0 : gap, flat ? gap : 0, gap * 0.8);
  }
  return draw(0, 0, Math.max(0.5, (LINE_WIDTHS[line.style] ?? 1) * scale));
}

/** One rectangle of cells: fills and lines as a drawing, text on top, then charts and pictures. */
function buildBlock(view: SheetView, area: Area, scale: number): HTMLElement {
  const box = view.box(area);
  const width = (box.right - box.left) * scale;
  const height = (box.bottom - box.top) * scale;
  const block = document.createElement('div');
  block.style.cssText = `position:absolute;width:${width}px;height:${height}px;`;

  const px = (column: number) => (view.left(column) - box.left) * scale;
  const py = (row: number) => (view.top(row) - box.top) * scale;
  const { extras, setup, merges } = view.sheet;
  const inner = document.createElement('div');
  // Two pixels of slack keep the outermost lines whole.
  inner.style.cssText = `position:absolute;left:0;top:0;width:${width}px;height:${height}px;overflow:hidden;`;

  let fills = '';
  let marks = '';
  const edges = new Map<string, CellBorder>();
  const setEdge = (key: string, line: CellBorder | undefined) => {
    const current = edges.get(key);
    if (line && (!current || (WEIGHTS[line.style] ?? 6) >= (WEIGHTS[current.style] ?? 6))) edges.set(key, line);
  };
  const texts: HTMLElement[] = [];

  for (let row = area.top; row <= area.bottom; row++) {
    const y = py(row);
    const h = py(row + 1) - y;
    if (h <= 0) continue;
    for (let column = area.left; column <= area.right; column++) {
      const x = px(column);
      const w = px(column + 1) - x;
      if (w <= 0) continue;
      const merge = view.merge(row, column);
      const look = view.look(row, column);
      const fill = merge ? view.look(merge.top, merge.left).fill : look.fill;
      if (fill) fills += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}"/>`;
      if (setup.gridLines) {
        const grid: CellBorder = { style: 'hair', color: '#9a9a9a' };
        if (!merge || column === merge.right) setEdge(`v${row},${column + 1}`, grid);
        if (!merge || row === merge.bottom) setEdge(`h${row + 1},${column}`, grid);
        if (column === area.left) setEdge(`v${row},${column}`, grid);
        if (row === area.top) setEdge(`h${row},${column}`, grid);
      }
      for (const side of SIDES) {
        // Inside a merged cell there are no lines.
        if (merge && merge[side] !== (side === 'left' || side === 'right' ? column : row)) continue;
        setEdge(edgeKey(side, row, column), look.borders[side]);
      }
      const { diagonalUp, diagonalDown } = look.borders;
      if (diagonalUp) marks += lineMarkup(diagonalUp, x, y + h, x + w, y, scale);
      if (diagonalDown) marks += lineMarkup(diagonalDown, x, y, x + w, y + h, scale);

      const key = `${row},${column}`;
      const bar = extras.bars.get(key);
      if (bar && bar.share > 0) {
        marks += `<rect x="${x + 2 * scale}" y="${y + 1.5 * scale}" width="${Math.max(0, (w - 4 * scale) * bar.share)}" height="${Math.max(0, h - 3 * scale)}" fill="${bar.color}" fill-opacity="0.65"/>`;
      }
      const icon = extras.icons.get(key);
      if (icon) marks += iconMarkup(icon, x + 3 * scale, y + h - Math.min(h, 20 * scale) / 2 - 6 * scale, 12 * scale);

      if (merge) continue;
      const cell = view.cell(row, column);
      if (cell?.text && !icon?.hideValue) {
        const node = cellText(view, row, column, { top: row, bottom: row, left: column, right: column }, cell, box, scale);
        if (node) texts.push(node);
      }
    }
    // Long text that starts left of this page and runs into it.
    for (let column = area.left - 1; column >= Math.max(0, area.left - OVERFLOW_COLUMNS); column--) {
      const cell = view.cell(row, column);
      if (!cell?.text && !view.merge(row, column)) continue;
      if (cell?.text && !view.merge(row, column) && cell.kind === 'text') {
        const node = cellText(view, row, column, { top: row, bottom: row, left: column, right: column }, cell, box, scale);
        if (node) texts.push(node);
      }
      break;
    }
  }
  for (const merge of merges) {
    if (merge.top > area.bottom || merge.bottom < area.top || merge.left > area.right || merge.right < area.left) continue;
    const cell = view.cell(merge.top, merge.left);
    if (!cell?.text || extras.icons.get(`${merge.top},${merge.left}`)?.hideValue) continue;
    const node = cellText(view, merge.top, merge.left, merge, cell, box, scale);
    if (node) texts.push(node);
  }

  let lines = '';
  for (const [key, line] of edges) {
    const [row, column] = key.slice(1).split(',').map(Number);
    const x = px(column);
    const y = py(row);
    lines += key[0] === 'h' ? lineMarkup(line, x, y, px(column + 1), y, scale) : lineMarkup(line, x, y, x, py(row + 1), scale);
  }
  block.append(drawingLayer(width, height, `<g shape-rendering="crispEdges">${fills}</g>${marks}`));
  inner.append(...texts);
  block.append(inner, drawingLayer(width, height, lines));

  const drawing = view.drawingFor(box, scale);
  if (drawing) {
    const layer = document.createElement('div');
    layer.style.cssText = `position:absolute;left:0;top:0;width:${width + 1}px;height:${height + 1}px;overflow:hidden;`;
    layer.append(drawing);
    block.append(layer);
  }
  return block;
}

const edgeKey = (side: Side, row: number, column: number) =>
  side === 'left' ? `v${row},${column}` : side === 'right' ? `v${row},${column + 1}` : side === 'top' ? `h${row},${column}` : `h${row + 1},${column}`;

function drawingLayer(width: number, height: number, markup: string): SVGSVGElement {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;';
  svg.innerHTML = markup;
  return svg;
}

/** Shapes on a 12 by 12 grid. */
const ICON_PATHS: Record<Icon['shape'], string> = {
  up: 'M6 1 11 6H8V11H4V6H1Z',
  down: 'M6 11 1 6H4V1H8V6H11Z',
  side: 'M11 6 6 11V8H1V4H6V1Z',
  slopeUp: 'M10.5 1.5V8L8.4 5.9 3.5 10.8 1.2 8.5 6.1 3.6 4 1.5Z',
  slopeDown: 'M10.5 10.5H4L6.1 8.4 1.2 3.5 3.5 1.2 8.4 6.1 10.5 4Z',
  circle: 'M6 1a5 5 0 1 0 0 10A5 5 0 1 0 6 1Z',
  diamond: 'M6 .5 11.5 6 6 11.5 .5 6Z',
  triangle: 'M6 1 11.5 11H.5Z',
  check: 'M1 6.5 2.7 4.8 4.8 7 9.4 2 11 3.6 4.8 10.2Z',
  cross: 'M2.6 1 6 4.4 9.4 1 11 2.6 7.6 6 11 9.4 9.4 11 6 7.6 2.6 11 1 9.4 4.4 6 1 2.6Z',
  exclamation: 'M4.8 1h2.4v6.3H4.8ZM4.8 8.7h2.4V11H4.8Z',
  flag: 'M2 1h1.2v.6H11L8.8 4.2 11 6.8H3.2V11H2Z',
  star: 'M6 .8 7.6 4.3 11.4 4.7 8.6 7.2 9.4 11 6 9 2.6 11 3.4 7.2 .6 4.7 4.4 4.3Z',
};

const iconMarkup = (icon: Icon, x: number, y: number, size: number) =>
  `<path d="${ICON_PATHS[icon.shape]}" fill="${icon.color}" transform="translate(${x} ${y}) scale(${size / 12})"/>`;

/* ------------------------------------------------------------------ */
/* Text in cells                                                       */
/* ------------------------------------------------------------------ */

function applyFont(style: CSSStyleDeclaration, font: CellFont, scale: number): void {
  style.fontFamily = fontFamily(font.name);
  style.fontSize = `${font.size * PX_PER_PT * scale * (font.script ? 0.7 : 1)}px`;
  style.fontWeight = font.bold ? '700' : '400';
  style.fontStyle = font.italic ? 'italic' : 'normal';
  style.color = font.color ?? '#000000';
  const lines = [font.underline && 'underline', font.strike && 'line-through'].filter(Boolean).join(' ');
  style.textDecoration = lines ? `${lines}${font.underline === 'double' ? ' double' : ''}` : 'none';
  if (font.script) style.verticalAlign = font.script;
}

/** A number too long for its cell: fewer decimals if the format allows it, or a row of # signs. */
function fitNumber(cell: Cell, look: CellStyle, width: number): string {
  // A substitute font can be slightly wider than the real one, so leave some slack.
  const fits = (text: string) => textWidth(text, look.font) <= width * 1.08 + 2;
  if (fits(cell.text)) return cell.text;
  const value = cell.value as number;
  if (look.format === 'General' && typeof value === 'number') {
    for (let digits = 10; digits >= 1; digits--) {
      const text = String(Number(value.toPrecision(digits)));
      // Only decimals may go; the whole part has to stay exact.
      if (Math.abs(Number(text) - value) < 1 && fits(text)) return text;
    }
  }
  return '#'.repeat(Math.max(1, Math.floor(width / Math.max(1, textWidth('#', look.font)))));
}

/**
 * The text of a cell, placed inside a block that starts at `origin`.
 * Returns null when none of it shows there.
 */
function cellText(view: SheetView, row: number, column: number, area: Area, cell: Cell, origin: Box, scale: number): HTMLElement | null {
  const look = view.look(row, column);
  const box = view.box(area);
  let { right } = box;
  const { left, top, bottom } = box;
  if (right <= left || bottom <= top) return null;

  let horizontal = look.horizontal;
  if (horizontal === 'general') horizontal = cell.kind === 'number' ? 'right' : cell.kind === 'text' ? 'left' : 'center';
  const isNumber = cell.kind === 'number';
  const merged = area.right > area.left;
  const isFree = (c: number) => !view.cell(row, c)?.text && !view.merge(row, c);

  // Text centred over a run of empty cells.
  if (horizontal === 'centerContinuous') {
    for (let c = area.right + 1; isFree(c) && view.look(row, c).horizontal === 'centerContinuous' && c < column + 50; c++) right = view.left(c + 1);
    horizontal = 'center';
  }
  // Turned text is placed by its own size, not by the width of the cell.
  const wrap = !look.rotation && (look.wrap || horizontal === 'justify' || horizontal === 'distributed');
  const indent = look.indent * INDENT;
  const room = right - left - 2 * CELL_PADDING - indent;

  let text = cell.text;
  if (isNumber && !wrap && !look.rotation && !look.shrink) text = fitNumber(cell, look, right - left - 2);
  if (horizontal === 'fill') {
    text = text.repeat(Math.max(1, Math.floor(room / Math.max(1, textWidth(text, look.font)))));
    horizontal = 'left';
  }
  let { font } = look;
  const needed = text.split('\n').reduce((most, line) => Math.max(most, textWidth(line, font)), 0);
  if (look.shrink && !wrap && needed > room) font = { ...font, size: Math.max(1, (font.size * room) / needed) };

  // Text that doesn't wrap runs on over empty neighbours.
  let clipLeft = left;
  let clipRight = right;
  if (!isNumber && !wrap && !merged && !look.rotation && !look.shrink && needed > room) {
    const extra = needed - room;
    const reachRight = horizontal === 'left' ? extra : horizontal === 'center' ? extra / 2 : 0;
    const reachLeft = horizontal === 'right' ? extra : horizontal === 'center' ? extra / 2 : 0;
    for (let c = column + 1; clipRight < right + reachRight && c < 16384 && isFree(c); c++) clipRight = view.left(c + 1);
    for (let c = column - 1; clipLeft > left - reachLeft && c >= 0 && isFree(c); c--) clipLeft = view.left(c);
  }
  if (clipRight <= origin.left || clipLeft >= origin.right) return null;

  const clip = document.createElement('div');
  clip.style.cssText =
    `position:absolute;overflow:hidden;left:${(clipLeft - origin.left) * scale}px;top:${(top - origin.top) * scale}px;` +
    `width:${(clipRight - clipLeft) * scale}px;height:${(bottom - top) * scale}px;`;
  const frame = document.createElement('div');
  const justify = { left: 'flex-start', right: 'flex-end', center: 'center' }[horizontal] ?? 'flex-start';
  const align = { top: 'flex-start', center: 'center', justify: 'flex-start', distributed: 'center' }[look.vertical] ?? 'flex-end';
  const padLeft = CELL_PADDING + (horizontal === 'right' ? 0 : indent);
  const padRight = CELL_PADDING + (horizontal === 'right' ? indent : 0);
  frame.style.cssText =
    `position:absolute;box-sizing:border-box;display:flex;top:0;left:${(left - clipLeft) * scale}px;` +
    `width:${(right - left) * scale}px;height:${(bottom - top) * scale}px;justify-content:${justify};align-items:${align};` +
    `padding:0 ${padRight * scale}px 0 ${padLeft * scale}px;`;

  const holder = document.createElement(cell.link ? 'a' : 'div');
  if (cell.link) holder.setAttribute('href', cell.link);
  applyFont(holder.style, font, scale);
  holder.style.flex = 'none';
  holder.style.lineHeight = String(LINE_HEIGHT);
  holder.style.whiteSpace = wrap ? 'pre-wrap' : 'pre';
  holder.style.textAlign = horizontal === 'justify' || horizontal === 'distributed' ? 'justify' : horizontal;
  if (wrap) {
    holder.style.width = '100%';
    holder.style.overflowWrap = 'anywhere';
  }

  const accounting = !wrap && !look.rotation && text === cell.text ? accountingParts(look.format, cell) : null;
  if (accounting) {
    holder.style.width = '100%';
    holder.style.display = 'flex';
    holder.style.justifyContent = 'space-between';
    for (const piece of accounting) {
      const part = document.createElement('span');
      part.textContent = piece;
      holder.append(part);
    }
  } else if (cell.runs && text === cell.text) {
    for (const run of cell.runs) {
      const part = document.createElement('span');
      part.textContent = run.text;
      applyFont(part.style, { ...font, underline: '', strike: false, ...run.font }, scale);
      holder.append(part);
    }
  } else {
    holder.textContent = text;
  }
  const turned = turnText(holder, look.rotation, needed * scale, text.split('\n').length * font.size * PX_PER_PT * LINE_HEIGHT * scale);
  frame.append(turned);
  clip.append(frame);
  return clip;
}

/** 1–90 turns text upwards, 91–180 downwards, 255 stacks the letters. Returns the element to place in the cell. */
function turnText(holder: HTMLElement, rotation: number, width: number, height: number): HTMLElement {
  const { style } = holder;
  if (!rotation) return holder;
  if (rotation === 255 || rotation === 90 || rotation === 180) {
    style.writingMode = 'vertical-rl';
    style.maxHeight = '100%';
    style.whiteSpace = 'pre-wrap';
    if (rotation === 255) style.textOrientation = 'upright';
    if (rotation === 90) style.transform = 'rotate(180deg)';
    return holder;
  }
  // At an angle: a box as big as the turned text, with the text centred in it.
  const degrees = rotation > 90 ? rotation - 90 : -rotation;
  const sin = Math.abs(Math.sin((degrees * Math.PI) / 180));
  const cos = Math.abs(Math.cos((degrees * Math.PI) / 180));
  const box = document.createElement('div');
  box.style.cssText = `position:relative;flex:none;width:${width * cos + height * sin}px;height:${width * sin + height * cos}px;`;
  style.position = 'absolute';
  style.left = '50%';
  style.top = '50%';
  style.transform = `translate(-50%,-50%) rotate(${degrees}deg)`;
  box.append(holder);
  return box;
}

/* ------------------------------------------------------------------ */
/* Page headers and footers                                            */
/* ------------------------------------------------------------------ */

/** Excel writes these as one line of codes, such as "&LReport&RPage &P of &N". */
function addMarginText(element: HTMLElement, codes: string, page: Page, info: PageInfo, edge: 'top' | 'bottom'): void {
  if (!codes) return;
  const { margins } = page.view.sheet.setup;
  const base: CellFont = { name: 'Calibri', size: 11, bold: false, italic: false, underline: '', strike: false };
  const columns: Record<string, HTMLElement> = {};
  let align = 'C';
  let font = { ...base };
  const write = (text: string) => {
    if (!text) return;
    if (!columns[align]) {
      const column = document.createElement('div');
      const side = align === 'L' ? 'left' : align === 'R' ? 'right' : 'center';
      const distance = (edge === 'top' ? margins.header : margins.footer) * PX_PER_IN;
      column.style.cssText =
        `position:absolute;${edge}:${distance}px;left:${margins.left * PX_PER_IN}px;right:${margins.right * PX_PER_IN}px;` +
        `text-align:${side};white-space:pre-wrap;line-height:1.25;`;
      columns[align] = column;
      element.append(column);
    }
    const part = document.createElement('span');
    part.textContent = text;
    applyFont(part.style, font, Math.min(1, Math.max(0.6, page.scale)));
    columns[align].append(part);
  };

  const now = new Date();
  const token = /&(?:"([^"]*)"|(\d{1,3})|K([0-9A-F]{6}|\d\d[+-]\d{3})|P([+-]\d+)?|([A-Z&]))|([^&]+)/gi;
  for (const match of codes.matchAll(token)) {
    const [whole, face, size, color, shift, letter, plain] = match;
    if (plain) write(plain.replace(/\r\n?/g, '\n'));
    else if (face !== undefined) {
      const [name, look = ''] = face.split(',');
      font = { ...font, name: name && name !== '-' ? name : font.name, bold: /bold/i.test(look), italic: /italic/i.test(look) };
    } else if (size) font = { ...font, size: Number(size) || font.size };
    else if (color) font = { ...font, color: /^[0-9A-F]{6}$/i.test(color) ? `#${color}` : font.color };
    else if (/^&P/i.test(whole)) write(String(info.number + Number(shift ?? 0)));
    else {
      switch (letter?.toUpperCase()) {
        case 'L':
        case 'C':
        case 'R':
          align = letter.toUpperCase();
          font = { ...base };
          break;
        case 'N':
          write(String(info.total));
          break;
        case 'D':
          write(now.toLocaleDateString());
          break;
        case 'T':
          write(now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }));
          break;
        case 'F':
          write(info.fileName);
          break;
        case 'A':
          write(page.view.sheet.name);
          break;
        case 'B':
          font = { ...font, bold: !font.bold };
          break;
        case 'I':
          font = { ...font, italic: !font.italic };
          break;
        case 'U':
        case 'E':
          font = { ...font, underline: font.underline ? '' : letter.toUpperCase() === 'E' ? 'double' : 'single' };
          break;
        case 'S':
          font = { ...font, strike: !font.strike };
          break;
        case 'X':
        case 'Y':
          font = { ...font, script: font.script ? undefined : letter.toUpperCase() === 'X' ? 'super' : 'sub' };
          break;
        case '&':
          write('&');
          break;
        // &G (a picture) and &Z (the folder) can't be shown.
      }
    }
  }
}
