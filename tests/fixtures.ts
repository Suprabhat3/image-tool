/** Small sample files, generated so the repo carries no binary fixtures. */
import { readFileSync } from "node:fs";
import { Document, Packer, Paragraph } from "docx";
import JSZip from "jszip";
import { PDFDocument, PDFName, PDFRawStream, StandardFonts, degrees } from "pdf-lib";
import sharp from "sharp";
import * as XLSX from "xlsx";
import { runQpdf } from "../utils/qpdf";

export interface PageSpec {
  width?: number;
  height?: number;
  rotate?: 0 | 90 | 180 | 270 | -90;
  crop?: [x: number, y: number, width: number, height: number];
}

/** A PDF whose page N says "Page N". */
export async function makePdf(pages: PageSpec[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  pages.forEach((spec, i) => {
    const page = pdf.addPage([spec.width ?? 595, spec.height ?? 842]);
    page.drawText(`Page ${i + 1}`, { x: 60, y: 400, size: 24, font });
    if (spec.rotate) page.setRotation(degrees(spec.rotate));
    if (spec.crop) page.setCropBox(...spec.crop);
  });
  return pdf.save();
}

export const asFile = (bytes: Uint8Array, name: string, type = "application/pdf") =>
  new File([bytes as BlobPart], name, { type });

/** Run qpdf in Node, the way the site does in the browser. */
export const qpdf = (pdf: Uint8Array, ...attempts: string[][]) =>
  runQpdf(pdf, attempts, { wasmBinary: readFileSync("node_modules/@neslinesli93/qpdf-wasm/dist/qpdf.wasm") });

/** A PDF that opens freely but limits printing, copying and editing. */
export const makeRestrictedPdf = async (pdf: Uint8Array) =>
  (await qpdf(pdf, ["--encrypt", "--user-password=", "--owner-password=owner", "--bits=256", "--print=none", "--extract=n", "--modify=none", "--"]))!;

/**
 * A page covered by one solid black scan stored as JBIG2, which many office
 * scanners use and pdf.js can only draw with its extra decoder.
 */
export async function makeJbig2Pdf(): Promise<Uint8Array> {
  const size = 64;
  // Fax (G4) coding: the first line is a black run, each later line repeats the one above.
  const bits = "001" + "00110101" + "0000001111" + "0000110111" + "11".repeat(size - 1) + "000000000001".repeat(2);
  const pixels = Buffer.from(bits.match(/.{1,8}/g)!.map((b) => parseInt(b.padEnd(8, "0"), 2)));
  const u32 = (...n: number[]) => Buffer.concat(n.map((v) => Buffer.from([v >>> 24, v >>> 16, v >>> 8, v])));
  const segment = (id: number, type: number, data: Buffer) =>
    Buffer.concat([u32(id), Buffer.from([type, 0, 1]), u32(data.length), data]);
  const jbig2 = Buffer.concat([
    segment(0, 48, Buffer.concat([u32(size, size, 0, 0), Buffer.from([0, 0, 0])])),
    segment(1, 38, Buffer.concat([u32(size, size, 0, 0), Buffer.from([0, 1]), pixels])),
  ]);

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([200, 200]);
  const image = pdf.context.register(
    PDFRawStream.of(
      pdf.context.obj({
        Type: "XObject",
        Subtype: "Image",
        Width: size,
        Height: size,
        ColorSpace: "DeviceGray",
        BitsPerComponent: 1,
        Filter: "JBIG2Decode",
        Length: jbig2.length,
      }),
      jbig2,
    ),
  );
  page.node.setXObject(PDFName.of("Scan"), image);
  page.node.addContentStream(pdf.context.register(pdf.context.stream("q 200 0 0 200 0 0 cm /Scan Do Q")));
  return pdf.save();
}

export const makePhoto = (width = 800, height = 600) =>
  sharp({ create: { width, height, channels: 3, background: "#3a7d5c" } }).jpeg().toBuffer();

/** A pen stroke on paper with a shadow across it, like a phone photo. */
export const makeSignaturePhoto = () =>
  sharp(
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="500">
      <defs><linearGradient id="g"><stop offset="0" stop-color="#f4f1ea"/><stop offset="1" stop-color="#8d8a84"/></linearGradient></defs>
      <rect width="900" height="500" fill="url(#g)"/>
      <path d="M200 300 C260 120 320 120 330 300 S430 380 470 240 S600 200 700 280" fill="none" stroke="#1b2a55" stroke-width="9"/>
    </svg>`),
  )
    .jpeg({ quality: 85 })
    .toBuffer();

export const makeDocx = (text: string) =>
  Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph(text)] }] }));

export function makeXlsx(text: string): Buffer {
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, XLSX.utils.aoa_to_sheet([["Item", "Price"], [text, 42]]), "Sheet1");
  return XLSX.write(book, { type: "buffer", bookType: "xlsx" });
}

/** The smallest one-slide presentation PowerPoint's format allows. */
export async function makePptx(text: string): Promise<Buffer> {
  const ns =
    'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
  const office = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const head = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const rels = (...items: [string, string][]) =>
    `${head}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${items
      .map(([type, target], i) => `<Relationship Id="rId${i + 1}" Type="${office}/${type}" Target="${target}"/>`)
      .join("")}</Relationships>`;
  const group =
    '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>';
  const box = `<p:sp><p:nvSpPr><p:cNvPr id="2" name="Title"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="914400" y="914400"/><a:ext cx="7315200" cy="914400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-US" sz="3200"><a:solidFill><a:srgbClr val="000000"/></a:solidFill><a:latin typeface="Arial"/></a:rPr><a:t>${text}</a:t></a:r></a:p></p:txBody></p:sp>`;
  const color = (name: string, hex: string) => `<a:${name}><a:srgbClr val="${hex}"/></a:${name}>`;
  const fill = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>';
  const theme = `${head}<a:theme ${ns} name="T"><a:themeElements><a:clrScheme name="C">${color("dk1", "000000")}${color("lt1", "FFFFFF")}${color("dk2", "222222")}${color("lt2", "EEEEEE")}${[1, 2, 3, 4, 5, 6].map((n) => color(`accent${n}`, "336699")).join("")}${color("hlink", "0000FF")}${color("folHlink", "800080")}</a:clrScheme><a:fontScheme name="F"><a:majorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="Arial"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="S"><a:fillStyleLst>${fill.repeat(3)}</a:fillStyleLst><a:lnStyleLst>${`<a:ln w="9525">${fill}</a:ln>`.repeat(3)}</a:lnStyleLst><a:effectStyleLst>${"<a:effectStyle><a:effectLst/></a:effectStyle>".repeat(3)}</a:effectStyleLst><a:bgFillStyleLst>${fill.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`;

  const main = "application/vnd.openxmlformats-officedocument";
  const part = (path: string, type: string) => `<Override PartName="/ppt/${path}.xml" ContentType="${main}.${type}+xml"/>`;
  const zip = new JSZip();
  zip.file(
    "[Content_Types].xml",
    `${head}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${part("presentation", "presentationml.presentation.main")}${part("slides/slide1", "presentationml.slide")}${part("slideLayouts/slideLayout1", "presentationml.slideLayout")}${part("slideMasters/slideMaster1", "presentationml.slideMaster")}${part("theme/theme1", "theme")}</Types>`,
  );
  zip.file("_rels/.rels", rels(["officeDocument", "ppt/presentation.xml"]));
  zip.file(
    "ppt/presentation.xml",
    `${head}<p:presentation ${ns}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst><p:sldSz cx="9144000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`,
  );
  zip.file("ppt/_rels/presentation.xml.rels", rels(["slideMaster", "slideMasters/slideMaster1.xml"], ["slide", "slides/slide1.xml"], ["theme", "theme/theme1.xml"]));
  zip.file("ppt/slides/slide1.xml", `${head}<p:sld ${ns}><p:cSld><p:spTree>${group}${box}</p:spTree></p:cSld></p:sld>`);
  zip.file("ppt/slides/_rels/slide1.xml.rels", rels(["slideLayout", "../slideLayouts/slideLayout1.xml"]));
  zip.file("ppt/slideLayouts/slideLayout1.xml", `${head}<p:sldLayout ${ns} type="blank"><p:cSld name="Blank"><p:spTree>${group}</p:spTree></p:cSld></p:sldLayout>`);
  zip.file("ppt/slideLayouts/_rels/slideLayout1.xml.rels", rels(["slideMaster", "../slideMasters/slideMaster1.xml"]));
  zip.file(
    "ppt/slideMasters/slideMaster1.xml",
    `${head}<p:sldMaster ${ns}><p:cSld><p:spTree>${group}</p:spTree></p:cSld><p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`,
  );
  zip.file("ppt/slideMasters/_rels/slideMaster1.xml.rels", rels(["slideLayout", "../slideLayouts/slideLayout1.xml"], ["theme", "../theme/theme1.xml"]));
  zip.file("ppt/theme/theme1.xml", theme);
  return zip.generateAsync({ type: "nodebuffer" });
}
