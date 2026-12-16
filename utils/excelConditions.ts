import { kid, kids, mixColors, type StylePatch, type WorkbookStyles } from './excelStyles';
import { parseArea, type Area, type Cell } from './excelWorkbook';

/**
 * Conditional formatting. Colour scales, data bars, icons and rules about a
 * cell's own value are worked out here. Rules built on free-form formulas are
 * only understood in their simplest shapes; the rest are skipped.
 */

export interface DataBar {
  /** 0 to 1 of the cell's width. */
  share: number;
  color: string;
}

export interface Icon {
  shape: 'up' | 'down' | 'side' | 'slopeUp' | 'slopeDown' | 'circle' | 'diamond' | 'triangle' | 'check' | 'cross' | 'exclamation' | 'flag' | 'star';
  color: string;
  hideValue: boolean;
}

/** Keyed by "row,column". */
export interface CellExtras {
  patches: Map<string, StylePatch[]>;
  bars: Map<string, DataBar>;
  icons: Map<string, Icon>;
}

type Cells = Map<number, Map<number, Cell>>;

interface Spot {
  row: number;
  column: number;
  cell?: Cell;
}

/** Rules can cover whole columns; only this many empty cells are worth checking. */
const MAX_EMPTY_SPOTS = 20_000;

const isTrue = (node: Element, name: string) => /^(1|true)$/.test(node.getAttribute(name) ?? '');
const isFalse = (node: Element, name: string) => /^(0|false)$/.test(node.getAttribute(name) ?? '');

export function evaluateFormats(root: Element, cells: Cells, styles: WorkbookStyles): CellExtras {
  const extras: CellExtras = { patches: new Map(), bars: new Map(), icons: new Map() };
  const stopped = new Set<string>();
  const rules = kids(root, 'conditionalFormatting')
    .flatMap((node) => {
      const areas = (node.getAttribute('sqref') ?? '').split(/\s+/).map(parseArea).filter((area) => area !== null);
      return kids(node, 'cfRule').map((rule) => ({ rule, areas, priority: Number(rule.getAttribute('priority') ?? 0) }));
    })
    .sort((a, b) => a.priority - b.priority);
  if (!rules.length) return extras;

  let lastRow = 0;
  for (const row of cells.keys()) lastRow = Math.max(lastRow, row);

  for (const { rule, areas } of rules) {
    if (!areas.length) continue;
    const spots = collectSpots(areas, cells, lastRow);
    const numbers: number[] = [];
    for (const { cell } of spots) if (cell?.kind === 'number') numbers.push(cell.value as number);
    const type = rule.getAttribute('type') ?? '';
    const open = spots.filter(({ row, column }) => !stopped.has(`${row},${column}`));

    if (type === 'colorScale') colorScale(rule, open, numbers, styles, extras);
    else if (type === 'dataBar') dataBars(rule, open, numbers, styles, extras);
    else if (type === 'iconSet') iconSet(rule, open, numbers, extras);
    else {
      const patch = styles.patches[Number(rule.getAttribute('dxfId') ?? -1)];
      const test = patch && ruleTest(rule, type, spots, numbers, cells, areas[0]);
      if (!test) continue;
      for (const spot of open) {
        if (!test(spot)) continue;
        const key = `${spot.row},${spot.column}`;
        addPatch(extras, key, patch);
        if (isTrue(rule, 'stopIfTrue')) stopped.add(key);
      }
    }
  }
  return extras;
}

function collectSpots(areas: Area[], cells: Cells, lastRow: number): Spot[] {
  const spots: Spot[] = [];
  let empty = 0;
  for (const area of areas) {
    for (let row = area.top; row <= Math.min(area.bottom, lastRow); row++) {
      const line = cells.get(row);
      for (let column = area.left; column <= area.right; column++) {
        const cell = line?.get(column);
        if (!cell && ++empty > MAX_EMPTY_SPOTS) break;
        spots.push({ row, column, cell });
      }
    }
  }
  return spots;
}

/** Patches are laid on in order. The first rule wins, so later ones go underneath. */
function addPatch(extras: CellExtras, key: string, patch: StylePatch): void {
  extras.patches.set(key, [patch, ...(extras.patches.get(key) ?? [])]);
}

/* ------------------------------------------------------------------ */
/* Rules that are true or false for a cell                              */
/* ------------------------------------------------------------------ */

type Value = number | string | boolean;

const same = (a: Value, b: Value) => (typeof a === 'string' && typeof b === 'string' ? a.toLowerCase() === b.toLowerCase() : a === b);

function compare(a: Value, operator: string, b: Value): boolean {
  if (operator === 'equal' || operator === '=') return same(a, b);
  if (operator === 'notEqual' || operator === '<>') return !same(a, b);
  // Excel counts any text as larger than any number.
  if (typeof a !== typeof b) return typeof a === 'string' ? /^(greater|>)/.test(operator) : /^(less|<)/.test(operator);
  const left = typeof a === 'string' ? a.toLowerCase() : a;
  const right = typeof b === 'string' ? b.toLowerCase() : b;
  switch (operator) {
    case 'greaterThan':
    case '>':
      return left > right;
    case 'greaterThanOrEqual':
    case '>=':
      return left >= right;
    case 'lessThan':
    case '<':
      return left < right;
    case 'lessThanOrEqual':
    case '<=':
      return left <= right;
    default:
      return false;
  }
}

/** A number, a quoted text, or a single cell. Anything else is undefined. */
function operand(formula: string, cells: Cells, spot: Spot, origin: Area): Value | undefined {
  const text = formula.trim().replace(/^=/, '');
  if (/^-?\d+(\.\d+)?(e[+-]?\d+)?%?$/i.test(text)) return parseFloat(text) / (text.endsWith('%') ? 100 : 1);
  const quoted = text.match(/^"((?:[^"]|"")*)"$/);
  if (quoted) return quoted[1].replace(/""/g, '"');
  if (/^(true|false)$/i.test(text)) return /^true$/i.test(text);
  const reference = text.match(/^(\$?)[A-Z]{1,3}(\$?)\d+$/i);
  const at = reference && parseArea(text);
  if (!at) return undefined;
  // References without $ move along with the cell being tested.
  const row = reference[2] ? at.top : at.top + spot.row - origin.top;
  const column = reference[1] ? at.left : at.left + spot.column - origin.left;
  return cells.get(row)?.get(column)?.value ?? '';
}

function ruleTest(
  rule: Element,
  type: string,
  spots: Spot[],
  numbers: number[],
  cells: Cells,
  origin: Area
): ((spot: Spot) => boolean) | null {
  const formulas = kids(rule, 'formula').map((node) => node.textContent ?? '');
  const words = (rule.getAttribute('text') ?? '').toLowerCase();
  const textOf = (spot: Spot) => (spot.cell?.text ?? '').toLowerCase();

  switch (type) {
    case 'cellIs': {
      const operator = rule.getAttribute('operator') ?? 'equal';
      return (spot) => {
        if (!spot.cell || spot.cell.text === '') return false;
        const { value } = spot.cell;
        const first = operand(formulas[0] ?? '', cells, spot, origin);
        if (first === undefined) return false;
        if (operator !== 'between' && operator !== 'notBetween') return compare(value, operator, first);
        const second = operand(formulas[1] ?? '', cells, spot, origin);
        if (second === undefined) return false;
        const [low, high] = compare(first, '<=', second) ? [first, second] : [second, first];
        const inside = compare(value, '>=', low) && compare(value, '<=', high);
        return operator === 'between' ? inside : !inside;
      };
    }
    case 'containsText':
      return (spot) => words !== '' && textOf(spot).includes(words);
    case 'notContainsText':
      return (spot) => !textOf(spot).includes(words);
    case 'beginsWith':
      return (spot) => words !== '' && textOf(spot).startsWith(words);
    case 'endsWith':
      return (spot) => words !== '' && textOf(spot).endsWith(words);
    case 'containsBlanks':
      return (spot) => textOf(spot).trim() === '';
    case 'notContainsBlanks':
      return (spot) => textOf(spot).trim() !== '';
    case 'containsErrors':
      return (spot) => spot.cell?.kind === 'error';
    case 'notContainsErrors':
      return (spot) => spot.cell?.kind !== 'error';
    case 'duplicateValues':
    case 'uniqueValues': {
      const counts = new Map<string, number>();
      for (const spot of spots) if (textOf(spot)) counts.set(textOf(spot), (counts.get(textOf(spot)) ?? 0) + 1);
      return (spot) => textOf(spot) !== '' && (type === 'duplicateValues') === (counts.get(textOf(spot)) ?? 0) > 1;
    }
    case 'top10': {
      if (!numbers.length) return null;
      const bottom = isTrue(rule, 'bottom');
      const rank = Number(rule.getAttribute('rank') ?? 10);
      const wanted = isTrue(rule, 'percent') ? Math.floor((numbers.length * rank) / 100) : rank;
      const count = Math.max(1, Math.min(numbers.length, wanted));
      const limit = [...numbers].sort((a, b) => (bottom ? a - b : b - a))[count - 1];
      return ({ cell }) => cell?.kind === 'number' && (bottom ? (cell.value as number) <= limit : (cell.value as number) >= limit);
    }
    case 'aboveAverage': {
      if (!numbers.length) return null;
      const above = !isFalse(rule, 'aboveAverage');
      const orEqual = isTrue(rule, 'equalAverage');
      const average = numbers.reduce((a, b) => a + b, 0) / numbers.length;
      const spread = Math.sqrt(numbers.reduce((a, b) => a + (b - average) ** 2, 0) / numbers.length);
      const limit = average + (above ? 1 : -1) * spread * Number(rule.getAttribute('stdDev') ?? 0);
      return ({ cell }) => {
        if (cell?.kind !== 'number') return false;
        const value = cell.value as number;
        return (above ? value > limit : value < limit) || (orEqual && value === limit);
      };
    }
    case 'expression': {
      const formula = (formulas[0] ?? '').replace(/\s+/g, ' ').trim();
      // Striped rows or columns.
      const stripes = formula.match(/^MOD\( ?(ROW|COLUMN)\( ?\) ?, ?(\d+) ?\) ?(=|<>|>) ?(\d+)$/i);
      if (stripes) {
        const byRow = /row/i.test(stripes[1]);
        return (spot) => compare(((byRow ? spot.row : spot.column) + 1) % Number(stripes[2]), stripes[3], Number(stripes[4]));
      }
      const parts = formula.match(/^(\$?[A-Z]{1,3}\$?\d+) ?(<>|>=|<=|=|>|<) ?(.+)$/i);
      if (!parts) return null;
      return (spot) => {
        const left = operand(parts[1], cells, spot, origin);
        const right = operand(parts[3], cells, spot, origin);
        return left !== undefined && right !== undefined && compare(left, parts[2], right);
      };
    }
    default:
      return null;
  }
}

/* ------------------------------------------------------------------ */
/* Scales, bars and icons                                              */
/* ------------------------------------------------------------------ */

/** The number a threshold stands for. */
function threshold(node: Element, numbers: number[]): number {
  const min = numbers.reduce((a, b) => Math.min(a, b), Infinity);
  const max = numbers.reduce((a, b) => Math.max(a, b), -Infinity);
  const value = Number(node.getAttribute('val') ?? 0);
  switch (node.getAttribute('type')) {
    case 'min':
      return min;
    case 'max':
      return max;
    case 'percent':
      return min + ((max - min) * value) / 100;
    case 'percentile': {
      const sorted = [...numbers].sort((a, b) => a - b);
      const at = ((sorted.length - 1) * value) / 100;
      const low = Math.floor(at);
      return sorted[low] + ((sorted[low + 1] ?? sorted[low]) - sorted[low]) * (at - low);
    }
    default:
      return Number.isFinite(value) ? value : min;
  }
}

function colorScale(rule: Element, spots: Spot[], numbers: number[], styles: WorkbookStyles, extras: CellExtras): void {
  const scale = kid(rule, 'colorScale');
  const colors = kids(scale, 'color').map((node) => styles.color(node) ?? '#ffffff');
  const stops = kids(scale, 'cfvo').map((node) => threshold(node, numbers));
  if (!numbers.length || colors.length < 2 || stops.length !== colors.length) return;
  for (const { row, column, cell } of spots) {
    if (cell?.kind !== 'number') continue;
    const value = cell.value as number;
    let i = 0;
    while (i < stops.length - 2 && value > stops[i + 1]) i++;
    const span = stops[i + 1] - stops[i];
    const share = span > 0 ? Math.max(0, Math.min(1, (value - stops[i]) / span)) : value > stops[i] ? 1 : 0;
    addPatch(extras, `${row},${column}`, { fill: mixColors(colors[i], colors[i + 1], share) });
  }
}

function dataBars(rule: Element, spots: Spot[], numbers: number[], styles: WorkbookStyles, extras: CellExtras): void {
  const bar = kid(rule, 'dataBar');
  const limits = kids(bar, 'cfvo');
  if (!numbers.length || limits.length < 2) return;
  const color = styles.color(kid(bar, 'color')) ?? '#638ec6';
  const high = threshold(limits[1], numbers);
  // Bars start at zero unless there are negative numbers, as in current versions of Excel.
  const lowest = threshold(limits[0], numbers);
  const low = limits[0].getAttribute('type') === 'min' ? Math.min(0, lowest) : lowest;
  if (high <= low) return;
  for (const { row, column, cell } of spots) {
    const key = `${row},${column}`;
    if (cell?.kind !== 'number' || extras.bars.has(key)) continue;
    extras.bars.set(key, { share: Math.max(0, Math.min(1, ((cell.value as number) - low) / (high - low))), color });
  }
}

const RED = '#e0403a';
const ORANGE = '#e98b3a';
const YELLOW = '#f2b632';
const LIME = '#a3bf4b';
const GREEN = '#4ba35a';
const GREY = '#7f7f7f';

/** From the lowest band to the highest. */
function iconsOf(name: string): Pick<Icon, 'shape' | 'color'>[] {
  const count = Number(name[0]) || 3;
  const colors =
    count === 3 ? [RED, YELLOW, GREEN] : count === 4 ? [RED, ORANGE, YELLOW, GREEN] : [RED, ORANGE, YELLOW, LIME, GREEN];
  let shapes: Icon['shape'][] = colors.map(() => 'circle');
  if (/Arrows/i.test(name)) {
    shapes =
      count === 3
        ? ['down', 'side', 'up']
        : count === 4
          ? ['down', 'slopeDown', 'slopeUp', 'up']
          : ['down', 'slopeDown', 'side', 'slopeUp', 'up'];
  } else if (/Triangles/i.test(name)) shapes = ['down', 'side', 'up'];
  else if (/Flags/i.test(name)) shapes = ['flag', 'flag', 'flag'];
  else if (/Signs/i.test(name)) shapes = ['diamond', 'triangle', 'circle'];
  else if (/Symbols/i.test(name)) shapes = ['cross', 'exclamation', 'check'];
  else if (/Stars/i.test(name)) shapes = ['star', 'star', 'star'];
  return shapes.map((shape, i) => ({ shape, color: /Gray/i.test(name) ? GREY : colors[i] }));
}

function iconSet(rule: Element, spots: Spot[], numbers: number[], extras: CellExtras): void {
  const set = kid(rule, 'iconSet');
  if (!set || !numbers.length) return;
  const icons = iconsOf(set.getAttribute('iconSet') ?? '3TrafficLights1');
  if (isTrue(set, 'reverse')) icons.reverse();
  const hideValue = isFalse(set, 'showValue');
  const limits = kids(set, 'cfvo').map((node) => ({ at: threshold(node, numbers), above: isFalse(node, 'gte') }));
  for (const { row, column, cell } of spots) {
    const key = `${row},${column}`;
    if (cell?.kind !== 'number' || extras.icons.has(key)) continue;
    const value = cell.value as number;
    let band = 0;
    limits.forEach(({ at, above }, i) => {
      if (i > 0 && (above ? value > at : value >= at)) band = i;
    });
    extras.icons.set(key, { ...icons[Math.min(band, icons.length - 1)], hideValue });
  }
}
