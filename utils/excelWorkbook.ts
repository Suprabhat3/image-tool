import type JSZip from 'jszip';
import type { WorkBook, WorkSheet } from 'xlsx';
import { evaluateFormats, type CellExtras } from './excelConditions';
import { kid, kids, parseXml, readStyles, type CellFont, type CellStyle, type StylePatch, type TablePart, type WorkbookStyles } from './excelStyles';

/**
 * Reads what a spreadsheet looks like. Values and number formats come from
 * SheetJS; sizes, styles, tables and print settings from the file's own XML
 * (only .xlsx has it: .xls and .csv keep values, sizes and merged cells).
 */

export interface TextRun {
  text: string;
  font: Partial<CellFont>;
}

export interface Cell {
  text: string;
  runs?: TextRun[];
  kind: 'number' | 'text' | 'boolean' | 'error';
  value: number | string | boolean;
  /** Index into WorkbookStyles.cells. */
  style: number;
  link?: string;
}

/** Rows and columns count from zero; both ends are included. */
export interface Area {
  top: number;
  left: number;
  bottom: number;
  right: number;
}

export interface HeaderFooterText {
  odd: string;
  even: string;
  first: string;
}

export interface PageSetup {
  /** Paper size in inches, portrait way up. Missing when the file doesn't say. */
  paper?: { width: number; height: number };
  orientation?: 'portrait' | 'landscape';
  /** Percent. */
  scale?: number;
  fitWidth?: number;
  fitHeight?: number;
  fit: boolean;
  acrossFirst: boolean;
  margins: { left: number; right: number; top: number; bottom: number; header: number; footer: number };
  gridLines: boolean;
  headings: boolean;
  centerX: boolean;
  centerY: boolean;
  firstPage?: number;
  rowBreaks: number[];
  columnBreaks: number[];
  areas: Area[];
  titleRows?: [number, number];
  titleColumns?: [number, number];
  header: HeaderFooterText;
  footer: HeaderFooterText;
  differentFirst: boolean;
  differentOddEven: boolean;
}

export interface Sheet {
  name: string;
  cells: Map<number, Map<number, Cell>>;
  rows: Map<number, { height?: number; hidden: boolean; style?: number }>;
  columns: { from: number; to: number; width?: number; hidden: boolean; style?: number }[];
  /** In points. */
  defaultRowHeight: number;
  /** In characters, as stored in the file. Undefined means Excel's standard width. */
  defaultColumnWidth?: number;
  hideEmptyRows: boolean;
  merges: Area[];
  tables: { area: Area; patch(row: number, column: number): StylePatch[] }[];
  extras: CellExtras;
  setup: PageSetup;
  drawing?: { xml: string; rels: string };
  /** A sheet that is nothing but a chart. */
  chartOnly: boolean;
}

export interface Workbook {
  sheets: Sheet[];
  styles: WorkbookStyles;
  zip: JSZip | null;
}

/* ------------------------------------------------------------------ */
/* References                                                          */
/* ------------------------------------------------------------------ */

const columnNumber = (letters: string) => [...letters.toUpperCase()].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

export function columnName(index: number): string {
  let name = '';
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  return name;
}

export function parseArea(reference: string): Area | null {
  const match = reference.match(/^\$?([A-Z]{1,3})\$?(\d+)(?::\$?([A-Z]{1,3})\$?(\d+))?$/i);
  if (!match) return null;
  const left = columnNumber(match[1]);
  const top = Number(match[2]) - 1;
  const right = match[3] ? columnNumber(match[3]) : left;
  const bottom = match[4] ? Number(match[4]) - 1 : top;
  return { top: Math.min(top, bottom), left: Math.min(left, right), bottom: Math.max(top, bottom), right: Math.max(left, right) };
}

const parseAreas = (list: string[]) => list.map(parseArea).filter((area) => area !== null);

/** The places a defined name points at, without the sheet name in front. */
const nameTargets = (text: string) => text.replace(/'(?:[^']|'')*'!/g, '').replace(/[^,!]*!/g, '').split(',');

/* ------------------------------------------------------------------ */
/* The workbook                                                        */
/* ------------------------------------------------------------------ */

/** "dd/mm/yyyy" the way this device writes dates: Excel's short date follows the computer's settings. */
function localDateFormat(): string {
  const codes: Record<string, string> = { day: 'dd', month: 'mm', year: 'yyyy' };
  return new Intl.DateTimeFormat(undefined, { day: '2-digit', month: '2-digit', year: 'numeric' })
    .formatToParts(new Date())
    .map((part) => codes[part.type] ?? part.value)
    .join('')
    .replace(/[^dmy./\- ]/g, '');
}

export async function readWorkbook(file: File): Promise<Workbook> {
  const XLSX = await import('xlsx');
  const buffer = await file.arrayBuffer();
  const book: WorkBook = XLSX.read(buffer, { type: 'array', cellStyles: true, cellNF: true, dateNF: localDateFormat() });

  const signature = new Uint8Array(buffer, 0, Math.min(2, buffer.byteLength));
  let zip: JSZip | null = null;
  if (signature[0] === 0x50 && signature[1] === 0x4b) {
    const { default: Zip } = await import('jszip');
    zip = await Zip.loadAsync(buffer);
    if (!zip.file('xl/workbook.xml')) zip = null;
  }
  const text = async (path: string) => zip?.file(path)?.async('string');

  const styles = readStyles(await text('xl/styles.xml'), await text('xl/theme/theme1.xml'));
  const sheets: Sheet[] = [];
  if (!zip) {
    book.SheetNames.forEach((name, i) => {
      if (!book.Workbook?.Sheets?.[i]?.Hidden) sheets.push(plainSheet(name, book.Sheets[name]));
    });
    return { sheets, styles, zip };
  }

  const root = parseXml((await text('xl/workbook.xml')) ?? '<workbook/>');
  const links = readLinks(await text('xl/_rels/workbook.xml.rels'));
  const strings = readSharedStrings(await text('xl/sharedStrings.xml'), styles);
  const names = kids(kid(root, 'definedNames'), 'definedName');
  for (const [index, entry] of kids(kid(root, 'sheets'), 'sheet').entries()) {
    if (/hidden/i.test(entry.getAttribute('state') ?? '')) continue;
    const name = entry.getAttribute('name') ?? '';
    const link = links.get(relationId(entry));
    const path = link && resolvePath('xl/workbook.xml', link.target);
    const xml = path && (await text(path));
    if (!xml) continue;
    const defined = (key: string) =>
      names.find((node) => node.getAttribute('name') === key && node.getAttribute('localSheetId') === String(index))?.textContent ?? '';
    sheets.push(
      await readSheet({
        name,
        path,
        xml,
        values: book.Sheets[name] ?? {},
        strings,
        styles,
        text,
        printArea: defined('_xlnm.Print_Area'),
        printTitles: defined('_xlnm.Print_Titles'),
      })
    );
  }
  return { sheets, styles, zip };
}

/** The r:id attribute, whatever prefix the file uses for it. */
const relationId = (node: Element | null | undefined) =>
  node ? (Array.from(node.attributes).find((a) => a.localName === 'id' && a.name.includes(':'))?.value ?? '') : '';

interface FileLink {
  target: string;
  type: string;
}

function readLinks(xml: string | undefined): Map<string, FileLink> {
  if (!xml) return new Map();
  return new Map(
    kids(parseXml(xml), 'Relationship').map((node) => [
      node.getAttribute('Id') ?? '',
      { target: node.getAttribute('Target') ?? '', type: (node.getAttribute('Type') ?? '').split('/').pop() ?? '' },
    ])
  );
}

function resolvePath(from: string, target: string): string {
  if (target.startsWith('/')) return target.slice(1);
  const parts = from.split('/').slice(0, -1);
  for (const step of target.split('/')) {
    if (step === '..') parts.pop();
    else if (step !== '.') parts.push(step);
  }
  return parts.join('/');
}

const linksPath = (path: string) => path.replace(/([^/]+)$/, '_rels/$1.rels');

/** Text with more than one look inside a cell. Null for plain text. */
function readRuns(node: Element | null, styles: WorkbookStyles): TextRun[] | null {
  const runs = kids(node, 'r');
  if (!runs.length) return null;
  return runs.map((run) => ({ text: kid(run, 't')?.textContent ?? '', font: styles.readFont(kid(run, 'rPr')) }));
}

const readSharedStrings = (xml: string | undefined, styles: WorkbookStyles) =>
  xml ? kids(parseXml(xml), 'si').map((node) => readRuns(node, styles)) : [];

/* ------------------------------------------------------------------ */
/* One sheet                                                           */
/* ------------------------------------------------------------------ */

interface SheetSource {
  name: string;
  path: string;
  xml: string;
  values: WorkSheet;
  strings: (TextRun[] | null)[];
  styles: WorkbookStyles;
  text(path: string): Promise<string | undefined>;
  printArea: string;
  printTitles: string;
}

const KINDS: Record<string, Cell['kind']> = { n: 'number', d: 'number', b: 'boolean', e: 'error', s: 'text' };

function readValue(raw: unknown): Pick<Cell, 'text' | 'kind' | 'value'> | null {
  const cell = raw as { t: string; v?: unknown; w?: string } | undefined;
  if (!cell || cell.t === 'z' || cell.v === undefined) return null;
  const value = cell.v instanceof Date ? cell.v.getTime() : (cell.v as number | string | boolean);
  const text = cell.w ?? (typeof value === 'boolean' ? String(value).toUpperCase() : String(value));
  return { text: text.replace(/\r\n?/g, '\n'), kind: KINDS[cell.t] ?? 'text', value };
}

const mergedAreas = (sheet: WorkSheet): Area[] =>
  (sheet['!merges'] ?? []).map(({ s, e }) => ({ top: s.r, left: s.c, bottom: e.r, right: e.c }));

const emptyExtras = (): CellExtras => ({ patches: new Map(), bars: new Map(), icons: new Map() });

/** .xls and .csv files. */
function plainSheet(name: string, source: WorkSheet): Sheet {
  const sheet: Sheet = {
    name,
    cells: new Map(),
    rows: new Map(),
    columns: [],
    defaultRowHeight: 15,
    hideEmptyRows: false,
    merges: mergedAreas(source),
    tables: [],
    extras: emptyExtras(),
    setup: readSetup(null, '', ''),
    chartOnly: false,
  };
  for (const [key, raw] of Object.entries(source)) {
    if (key.startsWith('!')) continue;
    const at = parseArea(key);
    const value = readValue(raw);
    if (at && value && value.text !== '') putCell(sheet, at.top, at.left, { ...value, style: 0, link: linkOf(raw) });
  }
  source['!cols']?.forEach((column, i) => {
    if (column) sheet.columns.push({ from: i, to: i, width: column.width, hidden: !!column.hidden });
  });
  source['!rows']?.forEach((row, i) => {
    if (row) sheet.rows.set(i, { height: row.hpt ?? (row.hpx ? row.hpx * 0.75 : undefined), hidden: !!row.hidden });
  });
  // A CSV has no column widths. Make columns wide enough to read.
  if (!sheet.columns.length) {
    const widths = new Map<number, number>();
    for (const row of sheet.cells.values()) {
      for (const [column, cell] of row) {
        const longest = cell.text.split('\n').reduce((most, line) => Math.max(most, line.length), 0);
        widths.set(column, Math.max(widths.get(column) ?? 0, longest));
      }
    }
    for (const [column, length] of widths) {
      sheet.columns.push({ from: column, to: column, width: Math.min(60, Math.max(8.43, length * 1.1 + 1.5)), hidden: false });
    }
  }
  return sheet;
}

function putCell(sheet: Sheet, row: number, column: number, cell: Cell): void {
  let line = sheet.cells.get(row);
  if (!line) sheet.cells.set(row, (line = new Map()));
  line.set(column, cell);
}

function linkOf(raw: unknown): string | undefined {
  const target = (raw as { l?: { Target?: string } } | undefined)?.l?.Target;
  return target && /^(https?|mailto|tel):/i.test(target) ? target : undefined;
}

const isTrue = (node: Element | null | undefined, name: string) => /^(1|true)$/.test(node?.getAttribute(name) ?? '');

function numberOf(node: Element | null | undefined, name: string): number | undefined {
  const value = node?.getAttribute(name);
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

async function readSheet(source: SheetSource): Promise<Sheet> {
  const { styles, values } = source;
  const root = parseXml(source.xml);
  const links = readLinks(await source.text(linksPath(source.path)));
  const format = kid(root, 'sheetFormatPr');
  const sheet: Sheet = {
    name: source.name,
    cells: new Map(),
    rows: new Map(),
    columns: [],
    defaultRowHeight: numberOf(format, 'defaultRowHeight') ?? 15,
    defaultColumnWidth: numberOf(format, 'defaultColWidth'),
    hideEmptyRows: isTrue(format, 'zeroHeight'),
    merges: mergedAreas(values),
    tables: [],
    extras: emptyExtras(),
    setup: readSetup(root, source.printArea, source.printTitles),
    chartOnly: root.localName === 'chartsheet',
  };

  for (const node of kids(kid(root, 'cols'), 'col')) {
    sheet.columns.push({
      from: (numberOf(node, 'min') ?? 1) - 1,
      to: (numberOf(node, 'max') ?? 1) - 1,
      width: numberOf(node, 'width'),
      hidden: isTrue(node, 'hidden'),
      style: numberOf(node, 'style'),
    });
  }

  let nextRow = 0;
  for (const rowNode of kids(kid(root, 'sheetData'), 'row')) {
    const row = (numberOf(rowNode, 'r') ?? nextRow + 1) - 1;
    nextRow = row + 1;
    sheet.rows.set(row, {
      height: numberOf(rowNode, 'ht'),
      hidden: isTrue(rowNode, 'hidden'),
      style: isTrue(rowNode, 'customFormat') ? (numberOf(rowNode, 's') ?? 0) : undefined,
    });
    let nextColumn = 0;
    for (const node of kids(rowNode, 'c')) {
      const column = parseArea(node.getAttribute('r') ?? '')?.left ?? nextColumn;
      nextColumn = column + 1;
      const raw = values[`${columnName(column)}${row + 1}`];
      const type = node.getAttribute('t');
      let runs: TextRun[] | null = null;
      if (type === 's') runs = source.strings[Number(kid(node, 'v')?.textContent)] ?? null;
      if (type === 'inlineStr') runs = readRuns(kid(node, 'is'), styles);
      putCell(sheet, row, column, {
        ...(readValue(raw) ?? { text: '', kind: 'text', value: '' }),
        ...(runs ? { runs } : {}),
        style: numberOf(node, 's') ?? 0,
        link: linkOf(raw),
      });
    }
  }

  for (const part of kids(kid(root, 'tableParts'), 'tablePart')) {
    const link = links.get(relationId(part));
    const xml = link && (await source.text(resolvePath(source.path, link.target)));
    const table = xml && readTable(parseXml(xml), styles);
    if (table) sheet.tables.push(table);
  }

  sheet.extras = evaluateFormats(root, sheet.cells, styles);

  const drawing = links.get(relationId(kid(root, 'drawing')));
  if (drawing) {
    const path = resolvePath(source.path, drawing.target);
    const xml = await source.text(path);
    if (xml) sheet.drawing = { xml, rels: (await source.text(linksPath(path))) ?? '' };
  }
  return sheet;
}

function readTable(node: Element, styles: WorkbookStyles): Sheet['tables'][number] | null {
  const area = parseArea(node.getAttribute('ref') ?? '');
  const info = kid(node, 'tableStyleInfo');
  const styleName = info?.getAttribute('name');
  if (!area || !info || !styleName) return null;
  const look = styles.table(styleName);
  const headers = numberOf(node, 'headerRowCount') ?? 1;
  const totals = numberOf(node, 'totalsRowCount') ?? 0;
  const bodyTop = area.top + headers;
  const bodyBottom = area.bottom - totals;

  /** The part of a look that applies to this cell of its area: outer lines only at the edges. */
  const fit = (patch: StylePatch | undefined, part: Area, row: number, column: number): StylePatch | null => {
    if (!patch) return null;
    const { borders = {}, inner } = patch;
    return {
      font: patch.font,
      fill: patch.fill,
      borders: {
        top: row === part.top ? borders.top : inner?.horizontal,
        bottom: row === part.bottom ? borders.bottom : inner?.horizontal,
        left: column === part.left ? borders.left : inner?.vertical,
        right: column === part.right ? borders.right : inner?.vertical,
      },
    };
  };

  return {
    area,
    patch(row, column) {
      const found: (StylePatch | null)[] = [];
      const add = (name: TablePart, part: Area) => found.push(fit(look[name], part, row, column));
      const wide = (at: number): Area => ({ top: at, bottom: at, left: area.left, right: area.right });
      // Later entries win, so this goes from general to specific.
      add('wholeTable', area);
      const inBody = row >= bodyTop && row <= bodyBottom;
      if (inBody && isTrue(info, 'showColumnStripes')) {
        const part = { top: bodyTop, bottom: bodyBottom, left: column, right: column };
        add((column - area.left) % 2 === 0 ? 'firstColumnStripe' : 'secondColumnStripe', part);
      }
      if (inBody && isTrue(info, 'showRowStripes')) {
        add((row - bodyTop) % 2 === 0 ? 'firstRowStripe' : 'secondRowStripe', wide(row));
      }
      const tall = { top: area.top, bottom: area.bottom, left: column, right: column };
      if (column === area.left && isTrue(info, 'showFirstColumn')) add('firstColumn', tall);
      if (column === area.right && isTrue(info, 'showLastColumn')) add('lastColumn', tall);
      if (headers && row < bodyTop) add('headerRow', wide(area.top));
      if (totals && row > bodyBottom) add('totalRow', wide(area.bottom));
      return found.filter((patch) => patch !== null);
    },
  };
}

/* ------------------------------------------------------------------ */
/* Print settings                                                      */
/* ------------------------------------------------------------------ */

const mm = (width: number, height: number) => ({ width: width / 25.4, height: height / 25.4 });

/** Paper codes used by Windows, in inches. */
const PAPERS: Record<number, { width: number; height: number }> = {
  1: { width: 8.5, height: 11 }, 2: { width: 8.5, height: 11 }, 3: { width: 11, height: 17 }, 4: { width: 17, height: 11 },
  5: { width: 8.5, height: 14 }, 6: { width: 5.5, height: 8.5 }, 7: { width: 7.25, height: 10.5 }, 8: mm(297, 420),
  9: mm(210, 297), 10: mm(210, 297), 11: mm(148, 210), 12: mm(250, 353), 13: mm(176, 250), 14: { width: 8.5, height: 13 },
  66: mm(420, 594), 70: mm(105, 148),
};

function readSetup(root: Element | null, printArea: string, printTitles: string): PageSetup {
  const page = kid(root, 'pageSetup');
  const margins = kid(root, 'pageMargins');
  const options = kid(root, 'printOptions');
  const texts = kid(root, 'headerFooter');
  const breaks = (name: string) => kids(kid(root, name), 'brk').map((node) => numberOf(node, 'id') ?? 0).filter((id) => id > 0);
  const words = (name: string) => kid(texts, name)?.textContent ?? '';
  const orientation = page?.getAttribute('orientation');

  const titles = nameTargets(printTitles);
  const titleRows = titles.map((part) => part.match(/^\$?(\d+):\$?(\d+)$/)).find(Boolean);
  const titleColumns = titles.map((part) => part.match(/^\$?([A-Z]+):\$?([A-Z]+)$/i)).find(Boolean);

  return {
    paper: PAPERS[numberOf(page, 'paperSize') ?? 0],
    orientation: orientation === 'landscape' || orientation === 'portrait' ? orientation : undefined,
    scale: numberOf(page, 'scale'),
    fitWidth: numberOf(page, 'fitToWidth'),
    fitHeight: numberOf(page, 'fitToHeight'),
    fit: isTrue(kid(kid(root, 'sheetPr'), 'pageSetUpPr'), 'fitToPage'),
    acrossFirst: page?.getAttribute('pageOrder') === 'overThenDown',
    margins: {
      left: numberOf(margins, 'left') ?? 0.7,
      right: numberOf(margins, 'right') ?? 0.7,
      top: numberOf(margins, 'top') ?? 0.75,
      bottom: numberOf(margins, 'bottom') ?? 0.75,
      header: numberOf(margins, 'header') ?? 0.3,
      footer: numberOf(margins, 'footer') ?? 0.3,
    },
    gridLines: isTrue(options, 'gridLines'),
    headings: isTrue(options, 'headings'),
    centerX: isTrue(options, 'horizontalCentered'),
    centerY: isTrue(options, 'verticalCentered'),
    firstPage: isTrue(page, 'useFirstPageNumber') ? numberOf(page, 'firstPageNumber') : undefined,
    rowBreaks: breaks('rowBreaks'),
    columnBreaks: breaks('colBreaks'),
    areas: parseAreas(nameTargets(printArea)),
    titleRows: titleRows ? [Number(titleRows[1]) - 1, Number(titleRows[2]) - 1] : undefined,
    titleColumns: titleColumns ? [columnNumber(titleColumns[1]), columnNumber(titleColumns[2])] : undefined,
    header: { odd: words('oddHeader'), even: words('evenHeader'), first: words('firstHeader') },
    footer: { odd: words('oddFooter'), even: words('evenFooter'), first: words('firstFooter') },
    differentFirst: isTrue(texts, 'differentFirst'),
    differentOddEven: isTrue(texts, 'differentOddEven'),
  };
}

/** A cell's own look, or that of its row or column when the cell has none. */
export function baseStyle(sheet: Sheet, styles: WorkbookStyles, row: number, column: number): CellStyle {
  const index =
    sheet.cells.get(row)?.get(column)?.style ??
    sheet.rows.get(row)?.style ??
    sheet.columns.find((c) => column >= c.from && column <= c.to)?.style ??
    0;
  return styles.cells[index] ?? styles.cells[0];
}
