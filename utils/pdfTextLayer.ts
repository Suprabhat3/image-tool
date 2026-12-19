import { PDFDocument, PDFHexString, PDFName, PDFPage, PDFRef, PDFString } from 'pdf-lib';

/**
 * An invisible text layer over a page picture, so text in the PDF can be
 * selected, searched and read aloud in any language.
 *
 * Letters are written with a tiny font that has no shapes (the trick OCR
 * software uses). Character codes are plain UTF-16, so every script works
 * without embedding a real font for it.
 */

export interface TextRunBox {
  text: string;
  /** In PDF points from the page's top-left corner. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The word continues in the next run, so no space goes between them. */
  joinsNext?: boolean;
}

export interface LinkBox {
  url: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** A 624-byte TrueType font whose only glyphs are blank, 500 units wide. */
const BLANK_FONT_BASE64 =
  'AAEAAAAKAIAAAwAgT1MvMkEXQVgAAAEoAAAAYGNtYXAADABzAAABkAAAADRnbHlmAAAAAAAAAcwAAAABaGVhZC2m8UoAAACsAAAANmhoZWEDIgEuAAAA5AAAACRobXR4AfQAAAAAAYgAAAAGbG9jYQAAAAAAAAHEAAAABm1heHAAAwACAAABCAAAACBuYW1lqZ2oKQAAAdAAAAB+cG9zdAADAAAAAAJQAAAAIAABAAAAAQAAapDkDl8PPPUAAwPoAAAAAOdIWDUAAAAA50hYNQAAAAAAAAAAAAAAAwACAAAAAAAAAAEAAAMg/zgAAAH0AAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAEAAAACAAAAAAAAAAAAAgAAAAAAAAAAAAAAAAAAAAAAAwH0AZAABQAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAPz8/PwAAACAAIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAgAAAB9AAAAAAAAAAAAAIAAAADAAAAFAADAAEAAAAUAAQAIAAAAAQABAABAAAAIP//AAAAIP///+EAAQAAAAAAAAAAAAAAAAAAAAAAAAAGAE4AAQAAAAAAAQAJAAAAAQAAAAAAAgAHAAkAAQAAAAAABgAJAAAAAwABBAkAAQASABAAAwABBAkAAgAOACIAAwABBAkABgASABBHbHlwaExlc3NSZWd1bGFyAEcAbAB5AHAAaABMAGUAcwBzAFIAZQBnAHUAbABhAHIAAAADAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

const FONT_KEY = 'TextLayer';

const TO_UNICODE = `/CIDInit /ProcSet findresource begin
12 dict begin
begincmap
/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def
/CMapName /Adobe-Identity-UCS def
/CMapType 2 def
1 begincodespacerange
<0000> <FFFF>
endcodespacerange
1 beginbfrange
<0000> <FFFF> <0000>
endbfrange
endcmap
CMapName currentdict /CMap defineresource pop
end
end`;

/** Add the blank font to a document once; pass the result to drawTextLayer. */
export function embedBlankFont(doc: PDFDocument): PDFRef {
  const { context } = doc;
  const bytes = Uint8Array.from(atob(BLANK_FONT_BASE64), (c) => c.charCodeAt(0));
  const fontFile = context.register(context.flateStream(bytes, { Length1: bytes.length }));
  const toUnicode = context.register(context.flateStream(TO_UNICODE));
  // Every character maps to glyph 1, the blank one.
  const glyphs = new Uint8Array(0x20000);
  for (let i = 1; i < glyphs.length; i += 2) glyphs[i] = 1;
  const cidToGid = context.register(context.flateStream(glyphs));
  const descriptor = context.register(
    context.obj({
      Type: 'FontDescriptor',
      FontName: 'GlyphLess',
      Flags: 4,
      FontBBox: [0, -200, 500, 800],
      ItalicAngle: 0,
      Ascent: 800,
      Descent: -200,
      CapHeight: 800,
      StemV: 80,
      FontFile2: fontFile,
    })
  );
  const descendant = context.register(
    context.obj({
      Type: 'Font',
      Subtype: 'CIDFontType2',
      BaseFont: 'GlyphLess',
      CIDSystemInfo: { Registry: PDFString.of('Adobe'), Ordering: PDFString.of('Identity'), Supplement: 0 },
      FontDescriptor: descriptor,
      DW: 500,
      CIDToGIDMap: cidToGid,
    })
  );
  return context.register(
    context.obj({
      Type: 'Font',
      Subtype: 'Type0',
      BaseFont: 'GlyphLess',
      Encoding: 'Identity-H',
      DescendantFonts: [descendant],
      ToUnicode: toUnicode,
    })
  );
}

function utf16Hex(text: string): string {
  let hex = '';
  for (let i = 0; i < text.length; i++) hex += text.charCodeAt(i).toString(16).padStart(4, '0');
  return hex;
}

const n = (value: number) => String(Math.round(value * 100) / 100);

/** Lay invisible words over the page, each stretched to the width it has in the picture. */
export function drawTextLayer(page: PDFPage, font: PDFRef, runs: TextRunBox[]): void {
  if (!runs.length) return;
  const pageHeight = page.getHeight();
  page.node.setFontDictionary(PDFName.of(FONT_KEY), font);
  const ops = ['q', 'BT', '3 Tr'];
  for (const run of runs) {
    const size = run.height * 0.8;
    const natural = run.text.length * 0.5 * size;
    if (natural <= 0 || run.width <= 0) continue;
    // The trailing space separates words when text is copied.
    ops.push(
      `/${FONT_KEY} ${n(size)} Tf`,
      `${n((run.width / natural) * 100)} Tz`,
      `1 0 0 1 ${n(run.x)} ${n(pageHeight - run.y - run.height * 0.8)} Tm`,
      `<${utf16Hex(run.joinsNext ? run.text : `${run.text} `)}> Tj`
    );
  }
  ops.push('ET', 'Q');
  const { context } = page.doc;
  page.node.addContentStream(context.register(context.flateStream(ops.join('\n'))));
}

/** Clickable areas that open a web address. */
export function addLinks(page: PDFPage, links: LinkBox[]): void {
  const pageHeight = page.getHeight();
  const { context } = page.doc;
  for (const link of links) {
    page.node.addAnnot(
      context.register(
        context.obj({
          Type: 'Annot',
          Subtype: 'Link',
          Rect: [link.x, pageHeight - link.y - link.height, link.x + link.width, pageHeight - link.y],
          Border: [0, 0, 0],
          A: { Type: 'Action', S: 'URI', URI: PDFHexString.of(asciiHex(link.url)) },
        })
      )
    );
  }
}

function asciiHex(url: string): string {
  return Array.from(new TextEncoder().encode(url), (b) => b.toString(16).padStart(2, '0')).join('');
}
