import { decodeImage, drawToCanvas } from './imagesToPdf';

/**
 * Turns a drawn, typed or photographed signature (or a line of text) into a
 * tightly trimmed PNG with a transparent background.
 */

export interface MarkImage {
  /** Data URL. */
  png: string;
  width: number;
  height: number;
}

export interface Point {
  /** 0–1 of the pad's width (both axes, so the shape never distorts). */
  x: number;
  y: number;
}
export type Stroke = Point[];

export type Ink = 'black' | 'blue';
export const INK: Record<Ink, { css: string; rgb: [number, number, number] }> = {
  black: { css: '#141414', rgb: [20, 20, 20] },
  blue: { css: '#1c3f94', rgb: [28, 63, 148] },
};

/** Pen width as a fraction of the pad's width. */
export const PEN_WIDTH = 0.0065;

/* ------------------------------------------------------------------ */
/* Pure pixel work (unit tested)                                       */
/* ------------------------------------------------------------------ */

/** Smallest rectangle holding every visible pixel, or null when there are none. */
export function inkBounds(rgba: Uint8ClampedArray, width: number, height: number, minAlpha = 24) {
  let left = width;
  let top = height;
  let right = -1;
  let bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] < minAlpha) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      if (y > bottom) bottom = y;
    }
  }
  return right < 0 ? null : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

/**
 * Lift ink off photographed paper, in place: paper becomes transparent and ink
 * takes one even colour. Each pixel is compared with the paper *around it*
 * rather than with one fixed level, so shadows and uneven light drop out.
 *
 * `strength` 0–100: higher keeps fainter lines (and more of any smudges).
 */
export function liftInk(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  color: [number, number, number],
  strength = 50
): void {
  const luma = new Uint8Array(width * height);
  for (let i = 0; i < luma.length; i++) {
    luma[i] = (rgba[i * 4] * 77 + rgba[i * 4 + 1] * 150 + rgba[i * 4 + 2] * 29) >> 8;
  }

  // Paper brightness per tile: the 80th percentile, so ink in the tile is ignored.
  const tile = Math.max(8, Math.round(Math.max(width, height) / 16));
  const cols = Math.ceil(width / tile);
  const rows = Math.ceil(height / tile);
  const paper = new Float32Array(cols * rows);
  const histogram = new Uint32Array(256);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      histogram.fill(0);
      let count = 0;
      for (let y = r * tile; y < Math.min(height, (r + 1) * tile); y++) {
        for (let x = c * tile; x < Math.min(width, (c + 1) * tile); x++) {
          histogram[luma[y * width + x]]++;
          count++;
        }
      }
      let level = 255;
      for (let above = histogram[255]; above < count * 0.2 && level > 0; ) above += histogram[--level];
      paper[r * cols + c] = Math.max(1, level);
    }
  }

  // How much darker than the paper a pixel must be to start, and to be solid.
  const start = 0.42 - 0.34 * (strength / 100);
  const solid = start + 0.18;

  const at = (r: number, c: number) =>
    paper[Math.min(rows - 1, Math.max(0, r)) * cols + Math.min(cols - 1, Math.max(0, c))];
  for (let y = 0; y < height; y++) {
    const fr = (y + 0.5) / tile - 0.5;
    const r0 = Math.floor(fr);
    const tr = fr - r0;
    for (let x = 0; x < width; x++) {
      const fc = (x + 0.5) / tile - 0.5;
      const c0 = Math.floor(fc);
      const tc = fc - c0;
      const local =
        (at(r0, c0) * (1 - tc) + at(r0, c0 + 1) * tc) * (1 - tr) +
        (at(r0 + 1, c0) * (1 - tc) + at(r0 + 1, c0 + 1) * tc) * tr;
      const i = y * width + x;
      const darker = 1 - luma[i] / local;
      const alpha = Math.min(1, Math.max(0, (darker - start) / (solid - start)));
      rgba[i * 4] = color[0];
      rgba[i * 4 + 1] = color[1];
      rgba[i * 4 + 2] = color[2];
      rgba[i * 4 + 3] = Math.round(alpha * 255);
    }
  }
}

/* ------------------------------------------------------------------ */
/* Canvas work                                                         */
/* ------------------------------------------------------------------ */

function newCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.ceil(width));
  canvas.height = Math.max(1, Math.ceil(height));
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Canvas not supported');
  return { canvas, ctx };
}

/** Cut away the empty border. Null when the canvas is blank. */
function trimmed(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): MarkImage | null {
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const box = inkBounds(data, canvas.width, canvas.height);
  if (!box) return null;
  const out = newCanvas(box.width, box.height);
  out.ctx.drawImage(canvas, -box.x, -box.y);
  const png = out.canvas.toDataURL('image/png');
  canvas.width = canvas.height = 0;
  out.canvas.width = out.canvas.height = 0;
  return { png, width: box.width, height: box.height };
}

/** Draw strokes at `scale` px per pad width, rounding the corners between points. */
export function drawStrokes(ctx: CanvasRenderingContext2D, strokes: Stroke[], scale: number, color: string) {
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = PEN_WIDTH * scale;
  ctx.lineCap = ctx.lineJoin = 'round';
  for (const stroke of strokes) {
    const pts = stroke.map((p) => ({ x: p.x * scale, y: p.y * scale }));
    if (!pts.length) continue;
    ctx.beginPath();
    if (pts.length === 1) {
      // A tap: the dot on an i.
      ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth * 0.75, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, (pts[i].x + pts[i + 1].x) / 2, (pts[i].y + pts[i + 1].y) / 2);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    ctx.stroke();
  }
}

/** `ratio` is the pad's height ÷ width. */
export function strokesToImage(strokes: Stroke[], ratio: number, ink: Ink): MarkImage | null {
  const scale = 1600;
  const { canvas, ctx } = newCanvas(scale, scale * ratio);
  drawStrokes(ctx, strokes, scale, INK[ink].css);
  return trimmed(canvas, ctx);
}

/** One line of text. `family` is a CSS font-family list; the font is loaded first. */
export async function textToImage(text: string, family: string, ink: Ink, px = 96): Promise<MarkImage | null> {
  const font = `${px}px ${family}`;
  // Falls back to the next family in the list if this one can't be loaded.
  await document.fonts.load(font, text).catch(() => undefined);
  const probe = newCanvas(1, 1).ctx;
  probe.font = font;
  // Generous room: script letters reach far outside their own box. Browsers cap canvases near 16,000 px.
  const width = Math.min(12000, probe.measureText(text).width + px * 2);
  const { canvas, ctx } = newCanvas(width, px * 3);
  ctx.font = font;
  ctx.fillStyle = INK[ink].css;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(text, px, px * 1.8, width - px * 2);
  return trimmed(canvas, ctx);
}

/** A photo of a signature on paper, with the paper removed. Null when no ink was found. */
export async function photoToImage(file: File, ink: Ink, strength: number): Promise<MarkImage | null> {
  const decoded = await decodeImage(file);
  let canvas: HTMLCanvasElement;
  try {
    const s = Math.min(1, 1400 / Math.max(decoded.width, decoded.height));
    // Drawn on white first, so signatures that are already transparent work too.
    canvas = drawToCanvas(decoded.image, Math.max(1, Math.round(decoded.width * s)), Math.max(1, Math.round(decoded.height * s)));
  } finally {
    decoded.release();
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas not supported');
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  liftInk(image.data, canvas.width, canvas.height, INK[ink].rgb, strength);
  ctx.putImageData(image, 0, 0);
  return trimmed(canvas, ctx);
}
