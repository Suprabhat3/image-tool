/**
 * Cell looks of an Excel workbook: fonts, fills, borders, alignment, colours
 * and table styles, read from xl/styles.xml and the theme.
 */

export interface CellFont {
  name: string;
  /** In points. */
  size: number;
  bold: boolean;
  italic: boolean;
  underline: '' | 'single' | 'double';
  strike: boolean;
  /** Undefined means automatic (black). */
  color?: string;
  script?: 'super' | 'sub';
}

export interface CellBorder {
  style: string;
  color: string;
}

export type Side = 'left' | 'right' | 'top' | 'bottom';
export const SIDES: Side[] = ['left', 'right', 'top', 'bottom'];

export interface CellStyle {
  font: CellFont;
  fill?: string;
  borders: Partial<Record<Side | 'diagonalUp' | 'diagonalDown', CellBorder>>;
  format: string;
  horizontal: string;
  vertical: string;
  wrap: boolean;
  shrink: boolean;
  indent: number;
  rotation: number;
}

/** Changes laid over a cell by a table style or conditional format. */
export interface StylePatch {
  font?: Partial<CellFont>;
  fill?: string;
  borders?: CellStyle['borders'];
  /** Lines between the cells of the area, as opposed to around it. */
  inner?: { horizontal?: CellBorder; vertical?: CellBorder };
}

export type TablePart = 'wholeTable' | 'headerRow' | 'totalRow' | 'firstColumn' | 'lastColumn' | 'firstRowStripe' | 'secondRowStripe' | 'firstColumnStripe' | 'secondColumnStripe';
export type TableLook = Partial<Record<TablePart, StylePatch>>;

export interface WorkbookStyles {
  cells: CellStyle[];
  patches: StylePatch[];
  defaultFont: CellFont;
  color(node: Element | null | undefined): string | undefined;
  table(name: string): TableLook;
  readFont(node: Element | null | undefined): Partial<CellFont>;
}

export const kid = (parent: Element | null | undefined, name: string): Element | null =>
  parent ? (Array.from(parent.children).find((child) => child.localName === name) ?? null) : null;
export const kids = (parent: Element | null | undefined, name: string): Element[] =>
  parent ? Array.from(parent.children).filter((child) => child.localName === name) : [];
export const parseXml = (xml: string): Element => new DOMParser().parseFromString(xml, 'application/xml').documentElement;

const DEFAULT_FONT: CellFont = { name: 'Calibri', size: 11, bold: false, italic: false, underline: '', strike: false };

const plainStyle = (font: CellFont): CellStyle => ({
  font,
  borders: {},
  format: 'General',
  horizontal: 'general',
  vertical: 'bottom',
  wrap: false,
  shrink: false,
  indent: 0,
  rotation: 0,
});

/* ------------------------------------------------------------------ */
/* Colours                                                             */
/* ------------------------------------------------------------------ */

const OFFICE_THEME = ['FFFFFF', '000000', 'E7E6E6', '44546A', '4472C4', 'ED7D31', 'A5A5A5', 'FFC000', '5B9BD5', '70AD47', '0563C1', '954F72'];

const INDEXED = (
  '000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF ' +
  '800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF ' +
  '000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 ' +
  '3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333'
).split(' ');

/** Excel's tint: lighter above zero, darker below. */
export function tint(hex: string, amount: number): string {
  if (!amount) return hex;
  const [r, g, b] = hexToRgb(hex).map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let l = (max + min) / 2;
  const d = max - min;
  const s = d === 0 ? 0 : l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (d) h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h /= 6;
  l = amount < 0 ? l * (1 + amount) : l * (1 - amount) + amount;
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    t = (t + 1) % 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return rgbToHex([channel(h + 1 / 3), channel(h), channel(h - 1 / 3)].map((v) => v * 255));
}

export function hexToRgb(hex: string): number[] {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

export const rgbToHex = (rgb: number[]) =>
  `#${rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`;

export const mixColors = (from: string, to: string, share: number) => {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  return rgbToHex(a.map((v, i) => v + (b[i] - v) * share));
};

function themeColors(xml: string | undefined): string[] {
  if (!xml) return OFFICE_THEME.map((c) => `#${c}`);
  const scheme = parseXml(xml).getElementsByTagNameNS('*', 'clrScheme')[0];
  // Excel numbers the light and dark pairs the other way round from the file.
  const order = ['lt1', 'dk1', 'lt2', 'dk2', 'accent1', 'accent2', 'accent3', 'accent4', 'accent5', 'accent6', 'hlink', 'folHlink'];
  return order.map((name, i) => {
    const node = kid(scheme, name)?.firstElementChild;
    const value = node?.getAttribute('lastClr') ?? node?.getAttribute('val') ?? '';
    return `#${/^[0-9a-f]{6}$/i.test(value) ? value : OFFICE_THEME[i]}`;
  });
}

/* ------------------------------------------------------------------ */
/* styles.xml                                                          */
/* ------------------------------------------------------------------ */

/** How much of the pattern colour each pattern shows. */
const PATTERN_SHARE: Record<string, number> = {
  gray125: 0.125, gray0625: 0.0625, lightGray: 0.25, mediumGray: 0.5, darkGray: 0.75,
  lightHorizontal: 0.25, lightVertical: 0.25, lightDown: 0.25, lightUp: 0.25, lightGrid: 0.35, lightTrellis: 0.4,
  darkHorizontal: 0.5, darkVertical: 0.5, darkDown: 0.5, darkUp: 0.5, darkGrid: 0.5, darkTrellis: 0.75,
};

const BUILT_IN_FORMATS: Record<number, string> = {
  0: 'General', 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%',
  37: '#,##0 ;(#,##0)', 38: '#,##0 ;[Red](#,##0)', 39: '#,##0.00;(#,##0.00)', 40: '#,##0.00;[Red](#,##0.00)',
  41: '_(* #,##0_);_(* \\(#,##0\\);_(* "-"_);_(@_)', 42: '_("$"* #,##0_);_("$"* \\(#,##0\\);_("$"* "-"_);_(@_)',
  43: '_(* #,##0.00_);_(* \\(#,##0.00\\);_(* "-"??_);_(@_)',
  44: '_("$"* #,##0.00_);_("$"* \\(#,##0.00\\);_("$"* "-"??_);_(@_)', 49: '@',
};

const isOn = (node: Element | null) => !!node && !/^(0|false|none)$/i.test(node.getAttribute('val') ?? '1');

export function readStyles(stylesXml?: string, themeXml?: string): WorkbookStyles {
  const theme = themeColors(themeXml);
  const root = stylesXml ? parseXml(stylesXml) : null;
  const palette = kids(kid(kid(root, 'colors'), 'indexedColors'), 'rgbColor').map((node) => node.getAttribute('rgb')?.slice(-6));

  const color = (node: Element | null | undefined): string | undefined => {
    if (!node) return undefined;
    const shade = Number(node.getAttribute('tint') ?? 0);
    const rgb = node.getAttribute('rgb');
    if (rgb && /^[0-9a-f]{6,8}$/i.test(rgb)) return tint(`#${rgb.slice(-6)}`, shade);
    const themed = node.getAttribute('theme');
    if (themed !== null) return tint(theme[Number(themed)] ?? '#000000', shade);
    const index = node.getAttribute('indexed');
    if (index !== null) {
      if (Number(index) >= 64) return undefined;
      return tint(`#${palette[Number(index)] ?? INDEXED[Number(index)] ?? '000000'}`, shade);
    }
    return undefined;
  };

  const readFont = (node: Element | null | undefined): Partial<CellFont> => {
    const font: Partial<CellFont> = {};
    if (!node) return font;
    const name = (kid(node, 'name') ?? kid(node, 'rFont'))?.getAttribute('val');
    if (name) font.name = name;
    const size = Number(kid(node, 'sz')?.getAttribute('val'));
    if (size > 0) font.size = size;
    if (kid(node, 'b')) font.bold = isOn(kid(node, 'b'));
    if (kid(node, 'i')) font.italic = isOn(kid(node, 'i'));
    if (kid(node, 'strike')) font.strike = isOn(kid(node, 'strike'));
    const line = kid(node, 'u');
    if (line) font.underline = !isOn(line) ? '' : /^double/.test(line.getAttribute('val') ?? '') ? 'double' : 'single';
    const ink = color(kid(node, 'color'));
    if (ink) font.color = ink;
    const script = kid(node, 'vertAlign')?.getAttribute('val');
    if (script === 'superscript') font.script = 'super';
    if (script === 'subscript') font.script = 'sub';
    return font;
  };

  const readFill = (node: Element | null | undefined, isPatch: boolean): string | undefined => {
    const gradient = kid(node, 'gradientFill');
    if (gradient) {
      const stops = kids(gradient, 'stop').map((stop) => color(kid(stop, 'color')) ?? '#ffffff');
      return stops.length > 1 ? mixColors(stops[0], stops[stops.length - 1], 0.5) : stops[0];
    }
    const pattern = kid(node, 'patternFill');
    if (!pattern) return undefined;
    const type = pattern.getAttribute('patternType') ?? (isPatch ? 'solid' : 'none');
    const front = color(kid(pattern, 'fgColor'));
    const back = color(kid(pattern, 'bgColor'));
    if (type === 'none') return undefined;
    // In conditional formats and table styles the plain fill colour is stored as the background.
    if (type === 'solid') return (isPatch ? (back ?? front) : front) ?? (isPatch ? undefined : '#000000');
    return mixColors(back ?? '#ffffff', front ?? '#000000', PATTERN_SHARE[type] ?? 0.5);
  };

  const readLine = (node: Element | null): CellBorder | undefined => {
    const style = node?.getAttribute('style');
    return style && style !== 'none' ? { style, color: color(kid(node, 'color')) ?? '#000000' } : undefined;
  };

  const readBorders = (node: Element | null | undefined): CellStyle['borders'] => {
    const borders: CellStyle['borders'] = {};
    for (const side of SIDES) {
      const names = side === 'left' ? ['left', 'start'] : side === 'right' ? ['right', 'end'] : [side];
      const line = names.map((name) => readLine(kid(node, name))).find(Boolean);
      if (line) borders[side] = line;
    }
    const diagonal = readLine(kid(node, 'diagonal'));
    if (diagonal && /^(1|true)$/.test(node?.getAttribute('diagonalUp') ?? '')) borders.diagonalUp = diagonal;
    if (diagonal && /^(1|true)$/.test(node?.getAttribute('diagonalDown') ?? '')) borders.diagonalDown = diagonal;
    return borders;
  };

  const fonts = kids(kid(root, 'fonts'), 'font').map((node): CellFont => ({ ...DEFAULT_FONT, ...readFont(node) }));
  const fills = kids(kid(root, 'fills'), 'fill').map((node) => readFill(node, false));
  const borders = kids(kid(root, 'borders'), 'border').map(readBorders);
  const formats = new Map(
    kids(kid(root, 'numFmts'), 'numFmt').map((node) => [Number(node.getAttribute('numFmtId')), node.getAttribute('formatCode') ?? 'General'])
  );
  const defaultFont = fonts[0] ?? DEFAULT_FONT;

  const cells = kids(kid(root, 'cellXfs'), 'xf').map((node): CellStyle => {
    const alignment = kid(node, 'alignment');
    const number = (name: string) => Number(node.getAttribute(name) ?? 0);
    const flag = (name: string) => /^(1|true)$/.test(alignment?.getAttribute(name) ?? '');
    return {
      font: fonts[number('fontId')] ?? defaultFont,
      fill: fills[number('fillId')],
      borders: borders[number('borderId')] ?? {},
      format: formats.get(number('numFmtId')) ?? BUILT_IN_FORMATS[number('numFmtId')] ?? 'General',
      horizontal: alignment?.getAttribute('horizontal') ?? 'general',
      vertical: alignment?.getAttribute('vertical') ?? 'bottom',
      wrap: flag('wrapText'),
      shrink: flag('shrinkToFit'),
      indent: Number(alignment?.getAttribute('indent') ?? 0),
      rotation: Number(alignment?.getAttribute('textRotation') ?? 0),
    };
  });
  if (!cells.length) cells.push(plainStyle(defaultFont));

  const patches = kids(kid(root, 'dxfs'), 'dxf').map((node): StylePatch => {
    const border = kid(node, 'border');
    return {
      font: readFont(kid(node, 'font')),
      fill: readFill(kid(node, 'fill'), true),
      borders: readBorders(border),
      inner: { horizontal: readLine(kid(border, 'horizontal')), vertical: readLine(kid(border, 'vertical')) },
    };
  });

  const custom = new Map<string, TableLook>();
  for (const node of kids(kid(root, 'tableStyles'), 'tableStyle')) {
    const look: TableLook = {};
    for (const part of kids(node, 'tableStyleElement')) {
      const patch = patches[Number(part.getAttribute('dxfId') ?? -1)];
      if (patch) look[part.getAttribute('type') as TablePart] = patch;
    }
    custom.set(node.getAttribute('name') ?? '', look);
  }

  return { cells, patches, defaultFont, color, readFont, table: (name) => custom.get(name) ?? builtInTable(name, theme) };
}

/* ------------------------------------------------------------------ */
/* Excel's own table styles, which files only mention by name           */
/* ------------------------------------------------------------------ */

function builtInTable(name: string, theme: string[]): TableLook {
  const match = name.match(/^TableStyle(Light|Medium|Dark)(\d+)$/);
  if (!match) return {};
  const number = Number(match[2]);
  const position = (number - 1) % 7;
  const group = Math.floor((number - 1) / 7);
  const black = theme[1];
  const white = theme[0];
  const main = position === 0 ? black : theme[3 + position];
  // Black can't be tinted the way a colour can; Excel uses greys.
  const light = (amount: number) =>
    position === 0 ? tint(white, amount > 0.7 ? -0.15 : amount > 0.5 ? -0.35 : -0.5) : tint(main, amount);
  const thin = (color: string): CellBorder => ({ style: 'thin', color });
  const medium = (color: string): CellBorder => ({ style: 'medium', color });
  const around = (line: CellBorder) => ({ left: line, right: line, top: line, bottom: line });
  const bold = { bold: true };
  const boldEnds: TableLook = { firstColumn: { font: bold }, lastColumn: { font: bold } };
  const headerOn = (color: string): StylePatch => ({ fill: color, font: { bold: true, color: white } });

  if (match[1] === 'Light') {
    if (group === 0) {
      const ink = position === 0 ? black : tint(main, -0.25);
      return {
        ...boldEnds,
        wholeTable: { font: { color: ink }, borders: { top: thin(main), bottom: thin(main) } },
        headerRow: { font: { bold: true, color: ink }, borders: { bottom: thin(main) } },
        totalRow: { font: { bold: true, color: ink }, borders: { top: thin(main) } },
        firstRowStripe: { fill: light(0.8) },
      };
    }
    if (group === 1) {
      return {
        ...boldEnds,
        wholeTable: { borders: around(thin(main)) },
        headerRow: headerOn(main),
        totalRow: { font: bold, borders: { top: { style: 'double', color: main } } },
        firstRowStripe: { borders: { top: thin(main), bottom: thin(main) } },
      };
    }
    return {
      ...boldEnds,
      wholeTable: { borders: around(thin(main)), inner: { horizontal: thin(main), vertical: thin(main) } },
      headerRow: { font: bold, borders: { bottom: medium(main) } },
      totalRow: { font: bold, borders: { top: { style: 'double', color: main } } },
      firstRowStripe: { fill: light(0.8) },
    };
  }

  if (match[1] === 'Medium') {
    if (group === 0) {
      const line = thin(light(0.4));
      return {
        ...boldEnds,
        wholeTable: { borders: around(line), inner: { horizontal: line } },
        headerRow: headerOn(main),
        totalRow: { font: bold, borders: { top: { style: 'double', color: main } } },
        firstRowStripe: { fill: light(0.8) },
      };
    }
    if (group === 1) {
      const strong = headerOn(main);
      return {
        wholeTable: { fill: light(0.8), inner: { horizontal: thin(white), vertical: thin(white) } },
        headerRow: { ...strong, borders: { bottom: { style: 'thick', color: white } } },
        totalRow: { ...strong, borders: { top: { style: 'thick', color: white } } },
        firstColumn: strong,
        lastColumn: strong,
        firstRowStripe: { fill: light(0.6) },
      };
    }
    if (group === 2) {
      const strong = headerOn(main);
      return {
        wholeTable: { borders: { top: medium(black), bottom: medium(black) } },
        headerRow: { ...strong, borders: { bottom: medium(black) } },
        totalRow: { borders: { top: { style: 'double', color: black } } },
        firstColumn: strong,
        lastColumn: strong,
        firstRowStripe: { fill: tint(white, -0.15) },
      };
    }
    const line = thin(light(0.4));
    return {
      ...boldEnds,
      wholeTable: { fill: light(0.8), borders: around(line), inner: { horizontal: line, vertical: line } },
      headerRow: { font: bold },
      totalRow: { font: bold, borders: { top: medium(main) } },
      firstRowStripe: { fill: light(0.6) },
    };
  }

  if (number <= 7) {
    const body = position === 0 ? tint(black, 0.45) : main;
    const deep = { fill: tint(body, -0.5), font: { bold: true, color: white } };
    return {
      wholeTable: { fill: body, font: { color: white } },
      headerRow: { fill: black, font: { bold: true, color: white }, borders: { bottom: medium(white) } },
      totalRow: { ...deep, borders: { top: medium(white) } },
      firstColumn: deep,
      lastColumn: deep,
      firstRowStripe: { fill: tint(body, -0.25) },
    };
  }
  const pair = number - 8;
  const header = pair === 0 ? black : theme[3 + pair * 2];
  const body = pair === 0 ? tint(white, -0.15) : tint(theme[2 + pair * 2], 0.8);
  const stripe = pair === 0 ? tint(white, -0.35) : tint(theme[2 + pair * 2], 0.6);
  return {
    ...boldEnds,
    wholeTable: { fill: body },
    headerRow: headerOn(header),
    totalRow: { font: bold, borders: { top: { style: 'double', color: black } } },
    firstRowStripe: { fill: stripe },
  };
}
