/**
 * How downloads are named: the visitor's own file name, what was done to it,
 * then when it was downloaded, e.g. "invoice_merged_2026-12-27_143205.pdf".
 *
 * The time makes every download a new name, so browsers never ask whether to
 * download a file again or rename it to "invoice (1).pdf". A page can't see
 * which files already exist, and remembering past names would mean storing them.
 */

/** Everything before the last dot. */
export const baseName = (name: string) => name.replace(/\.[^/.]+$/, '');

/** "invoice.pdf" + "merged" → "invoice_merged.pdf" */
export const outputName = (source: string, action: string, ext: string) =>
  `${baseName(source) || 'file'}_${action}.${ext}`;

/** A time this site added earlier. Only after one of our own endings, so a date in the visitor's file name stays. */
const OLD_TIME =
  /(_(?:merged|compressed|edited|numbered|signed|protected|unlocked|converted|cropped|images|split|extract|selected_pages|pages?_\d+(?:-\d+)?|\d+x\d+))_\d{4}-\d{2}-\d{2}_\d{6}(?=_|$)/g;

/** Phones and Linux allow 255 bytes in a name; this leaves room for the time and the ending. */
const MAX_BYTES = 200;
const KEEP_END = 40;

function shorten(base: string): string {
  const size = (s: string) => new TextEncoder().encode(s).length;
  if (size(base) <= MAX_BYTES) return base;
  // Cut from the middle: the end says what was done and which page it is.
  const chars = [...base];
  const end = chars.slice(-KEEP_END).join('');
  const start = chars.slice(0, -KEEP_END);
  while (start.length && size(start.join('')) + size(end) + 3 > MAX_BYTES) start.pop();
  return `${start.join('')}…${end}`;
}

let last = 0;

/** The name to save under, different every time it is called. */
export function downloadName(name: string, now = Date.now()): string {
  // Two downloads in the same second must differ too.
  last = Math.max(Math.floor(now / 1000), last + 1);
  const d = new Date(last * 1000);
  const two = (n: number) => String(n).padStart(2, '0');
  const time = `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`;
  const base = baseName(name);
  return `${shorten(base.replace(OLD_TIME, '$1'))}_${time}${name.slice(base.length)}`;
}
