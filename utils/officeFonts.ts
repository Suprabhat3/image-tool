import type { PptxFiles, PresentationData } from '@aiden0z/pptx-renderer';

/**
 * Fonts for rendering Office files the way Word, Excel and PowerPoint would.
 *
 * - Fonts saved inside the file are unpacked and used as they are.
 * - Office fonts this device doesn't have (Calibri on a phone, say) are
 *   replaced with open fonts that have the same letter widths, so lines break
 *   in the same places. These are served from this site (public/fonts/office).
 *
 * Everything is also kept as CSS, because a page is drawn through an SVG
 * picture and those can't see the page's fonts.
 */

export interface FontFile {
  family: string;
  weight: string;
  style: string;
  range?: string;
  format: 'truetype' | 'woff2';
  bytes: ArrayBuffer;
  css?: string;
}

export interface OfficeFonts {
  /** @font-face rules for the fonts that appear in this markup. */
  cssFor(markup: string): string;
  /** True if the device can show this font (installed, or provided here). */
  has(family: string): boolean;
  dispose(): void;
}

type Substitute = 'carlito' | 'caladea' | 'arimo' | 'tinos' | 'cousine';

const FONT_PATH = '/fonts/office';
const RANGES = {
  latin:
    'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
  'latin-ext':
    'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',
} as const;

export const isSymbolFont = (family: string) => /^(wingdings|webdings|symbol|marlett|zapf ?dingbats)/i.test(family.trim());

/** The open font that best stands in for a missing one. */
function substituteFor(family: string): Substitute {
  const name = family.toLowerCase();
  if (/mono|courier|consol|menlo|\bcode\b|typewriter/.test(name)) return 'cousine';
  if (/cambria|constantia/.test(name)) return 'caladea';
  if (/arial|helvetica|liberation sans|arimo|\binter\b|roboto/.test(name)) return 'arimo';
  if (/sans/.test(name)) return 'carlito';
  if (/times|georgia|garamond|roman|serif|palatino|baskerville|playfair|merriweather|\blora\b|didot|bodoni|bookman|antiqua|century|slab/.test(name)) {
    return 'tinos';
  }
  return 'carlito';
}

/** Is the font installed? Text set in a missing font is exactly as wide as in the fallback. */
export function isInstalled(family: string): boolean {
  const ctx = document.createElement('canvas').getContext('2d');
  if (!ctx) return true;
  const sample = 'mmmwwwiiill 0123 AaGgQq@#';
  const quoted = `"${family.replace(/["\\]/g, '')}"`;
  return ['monospace', 'serif', 'sans-serif'].some((generic) => {
    ctx.font = `64px ${generic}`;
    const fallback = ctx.measureText(sample).width;
    ctx.font = `64px ${quoted}, ${generic}`;
    return Math.abs(ctx.measureText(sample).width - fallback) > 0.5;
  });
}

/** Every font name the presentation mentions. */
function fontNames(files: PptxFiles): Set<string> {
  const names = new Set<string>();
  const parts = [files.slides, files.slideLayouts, files.slideMasters, files.charts, files.diagramDrawings];
  const collect = (xml: string, pattern: RegExp) => {
    for (const match of xml.matchAll(pattern)) {
      const name = match[1].replace(/&amp;/g, '&').trim();
      if (name && !name.startsWith('+')) names.add(name);
    }
  };
  for (const part of parts) for (const xml of part.values()) collect(xml, /\btypeface="([^"]*)"/g);
  // A theme also lists a font for every script on earth (<a:font script=…>); only its Latin pair is used.
  for (const xml of files.themes.values()) collect(xml, /<a:latin\b[^>]*\btypeface="([^"]*)"/g);
  return names;
}

function toBase64(bytes: ArrayBuffer): string {
  const view = new Uint8Array(bytes);
  let binary = '';
  for (let i = 0; i < view.length; i += 0x8000) binary += String.fromCharCode(...view.subarray(i, i + 0x8000));
  return btoa(binary);
}

function faceCss(face: FontFile): string {
  face.css ??=
    `@font-face{font-family:"${face.family}";font-weight:${face.weight};font-style:${face.style};` +
    (face.range ? `unicode-range:${face.range};` : '') +
    `src:url(data:font/${face.format === 'woff2' ? 'woff2' : 'ttf'};base64,${toBase64(face.bytes)}) format("${face.format}");}`;
  return face.css;
}

const substituteCache = new Map<string, Promise<ArrayBuffer>>();

function loadSubstitute(file: string): Promise<ArrayBuffer> {
  let pending = substituteCache.get(file);
  if (!pending) {
    pending = fetch(`${FONT_PATH}/${file}`).then((response) => {
      if (!response.ok) throw new Error(`Font ${file}: ${response.status}`);
      return response.arrayBuffer();
    });
    pending.catch(() => substituteCache.delete(file));
    substituteCache.set(file, pending);
  }
  return pending;
}

async function unpackEmbeddedFonts(presentation: PresentationData, used: Set<string>): Promise<FontFile[]> {
  const wanted = (presentation.embeddedFonts ?? []).filter((font) => used.has(font.family));
  if (!wanted.length) return [];
  const { eotToTtf } = await import('mtx-decompressor');
  const faces: FontFile[] = [];
  for (const font of wanted) {
    try {
      const ttf = eotToTtf(font.data);
      faces.push({
        family: font.renderFamily,
        weight: font.weight,
        style: font.style,
        format: 'truetype',
        bytes: ttf.slice().buffer as ArrayBuffer,
      });
    } catch (error) {
      console.warn(`Could not read the embedded font ${font.family}:`, error);
    }
    // Unpacking is heavy; let the page breathe between fonts.
    await new Promise((resolve) => setTimeout(resolve));
  }
  return faces;
}

async function loadSubstitutes(missing: string[]): Promise<FontFile[]> {
  const jobs = missing.flatMap((family) => {
    const font = substituteFor(family);
    return ['400', '700'].flatMap((weight) =>
      ['normal', 'italic'].flatMap((style) =>
        (Object.keys(RANGES) as (keyof typeof RANGES)[]).map(async (subset): Promise<FontFile | null> => {
          try {
            const bytes = await loadSubstitute(`${font}-${subset}-${weight}-${style}.woff2`);
            return { family, weight, style, range: RANGES[subset], format: 'woff2', bytes };
          } catch {
            return null; // offline: the device's own fallback has to do
          }
        })
      )
    );
  });
  return (await Promise.all(jobs)).filter((face) => face !== null);
}

export async function prepareSlideFonts(presentation: PresentationData, files: PptxFiles): Promise<OfficeFonts> {
  const names = fontNames(files);
  const embedded = await unpackEmbeddedFonts(presentation, names);
  const unpacked = new Set(embedded.map((face) => face.family));
  const provided = new Set<string>();
  for (const font of presentation.embeddedFonts ?? []) if (unpacked.has(font.renderFamily)) provided.add(font.family);

  return prepareFonts(names, embedded, provided);
}

/**
 * Make the named fonts available to the page.
 * @param embedded fonts unpacked from the file
 * @param provided names the embedded fonts stand for, when they are registered under another name
 */
export async function prepareFonts(
  names: Iterable<string>,
  embedded: FontFile[] = [],
  provided = new Set(embedded.map((face) => face.family))
): Promise<OfficeFonts> {
  const missing = [...new Set(names)].filter((name) => !provided.has(name) && !isSymbolFont(name) && !isInstalled(name));
  const faces = [...embedded, ...(await loadSubstitutes(missing))];

  const registered: FontFace[] = [];
  await Promise.all(
    faces.map(async (face) => {
      try {
        const fontFace = new FontFace(face.family, face.bytes.slice(0), {
          weight: face.weight,
          style: face.style,
          ...(face.range ? { unicodeRange: face.range } : {}),
        });
        await fontFace.load();
        document.fonts.add(fontFace);
        registered.push(fontFace);
      } catch (error) {
        console.warn(`Could not use the font ${face.family}:`, error);
      }
    })
  );

  return {
    cssFor: (markup) =>
      faces
        .filter((face) => markup.includes(face.family))
        .map(faceCss)
        .join(''),
    has: (family) => provided.has(family) || isInstalled(family),
    dispose: () => registered.forEach((fontFace) => document.fonts.delete(fontFace)),
  };
}
