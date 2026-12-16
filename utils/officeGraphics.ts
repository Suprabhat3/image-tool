import type JSZip from 'jszip';
import type { PptxFiles } from '@aiden0z/pptx-renderer';
import type { OfficeFonts } from './officeFonts';
import type { PictureCache } from './pageCapture';
import { keepTextSize, layOutSlide, type LaidOutSlide } from './pptxToPdf';

/**
 * Draws the charts, shapes and pictures of Word and Excel files.
 *
 * All Office apps describe these the same way (DrawingML), so they are placed
 * on a blank slide and drawn by the PowerPoint renderer.
 */

const NS_A = 'http://schemas.openxmlformats.org/drawingml/2006/main';
const NS_R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const NS_P = 'http://schemas.openxmlformats.org/presentationml/2006/main';
const NS_REL = 'http://schemas.openxmlformats.org/package/2006/relationships';
const REL_TYPE = NS_R;
export const EMU_PER_PX = 9525;

const rels = (entries: string) => `<Relationships xmlns="${NS_REL}">${entries}</Relationships>`;
const ROOT_NS = `xmlns:a="${NS_A}" xmlns:r="${NS_R}" xmlns:p="${NS_P}"`;
const EMPTY_TREE =
  '<p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>';
const COLOR_MAP =
  '<p:clrMap bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"/>';

const FALLBACK_THEME =
  `<a:theme xmlns:a="${NS_A}" name="Office"><a:themeElements><a:clrScheme name="Office">` +
  '<a:dk1><a:sysClr val="windowText" lastClr="000000"/></a:dk1><a:lt1><a:sysClr val="window" lastClr="FFFFFF"/></a:lt1>' +
  '<a:dk2><a:srgbClr val="44546A"/></a:dk2><a:lt2><a:srgbClr val="E7E6E6"/></a:lt2>' +
  '<a:accent1><a:srgbClr val="4472C4"/></a:accent1><a:accent2><a:srgbClr val="ED7D31"/></a:accent2>' +
  '<a:accent3><a:srgbClr val="A5A5A5"/></a:accent3><a:accent4><a:srgbClr val="FFC000"/></a:accent4>' +
  '<a:accent5><a:srgbClr val="5B9BD5"/></a:accent5><a:accent6><a:srgbClr val="70AD47"/></a:accent6>' +
  '<a:hlink><a:srgbClr val="0563C1"/></a:hlink><a:folHlink><a:srgbClr val="954F72"/></a:folHlink></a:clrScheme>' +
  '<a:fontScheme name="Office"><a:majorFont><a:latin typeface="Calibri Light"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont>' +
  '<a:minorFont><a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme>' +
  '</a:themeElements></a:theme>';

/** The chart, picture and theme files of a Word ("word") or Excel ("xl") package. */
export interface GraphicParts {
  root: 'word' | 'xl';
  theme: string;
  charts: Map<string, string>;
  chartRels: Map<string, string>;
  chartStyles: Map<string, string>;
  chartColors: Map<string, string>;
  diagramDrawings: Map<string, string>;
  media: Map<string, Uint8Array>;
}

export async function readGraphicParts(zip: JSZip, root: 'word' | 'xl'): Promise<GraphicParts> {
  const parts: GraphicParts = {
    root,
    theme: (await zip.file(`${root}/theme/theme1.xml`)?.async('string')) ?? FALLBACK_THEME,
    charts: new Map(),
    chartRels: new Map(),
    chartStyles: new Map(),
    chartColors: new Map(),
    diagramDrawings: new Map(),
    media: new Map(),
  };
  const jobs = Object.values(zip.files).map(async (entry) => {
    if (entry.dir || !entry.name.startsWith(`${root}/`)) return;
    const path = `ppt/${entry.name.slice(root.length + 1)}`;
    const name = path.split('/').pop()!;
    if (path.startsWith('ppt/media/')) {
      parts.media.set(path, await entry.async('uint8array'));
    } else if (/^ppt\/charts\/_rels\//.test(path)) {
      parts.chartRels.set(path, relativeTargets(await entry.async('string'), root));
    } else if (/^ppt\/charts\/[^/]+\.xml$/.test(path)) {
      const group = /^style/i.test(name) ? parts.chartStyles : /^colors/i.test(name) ? parts.chartColors : parts.charts;
      group.set(path, await entry.async('string'));
    } else if (/^ppt\/diagrams\/drawing[^/]*\.xml$/.test(path)) {
      parts.diagramDrawings.set(path, await entry.async('string'));
    }
  });
  await Promise.all(jobs);
  return parts;
}

/** Links between files, rewritten so they also work from a slide's folder. */
function relativeTargets(xml: string, root: 'word' | 'xl'): string {
  return xml.replace(/Target="\/(word|xl)\//g, (match, from) => (from === root ? 'Target="../' : match));
}

export interface GraphicsPage {
  /** Size in CSS pixels. */
  width: number;
  height: number;
  /** p:sp, p:pic, p:graphicFrame… elements. */
  shapes: string;
  /** The relationships file these shapes refer to. */
  rels: string;
}

/** Lay out shapes off-screen on a page without background. Call dispose when done. */
export async function layOutGraphics(
  page: GraphicsPage,
  parts: GraphicParts,
  fonts: OfficeFonts,
  pictures: PictureCache
): Promise<LaidOutSlide> {
  const renderer = await import('@aiden0z/pptx-renderer');
  let links = relativeTargets(page.rels, parts.root);
  // A Word document sits next to its folders; a slide sits one level deeper.
  if (parts.root === 'word') links = links.replace(/Target="(charts|media|diagrams)\//g, 'Target="../$1/');
  const entries =
    links.match(/<Relationship\b[^>]*>/g)?.map((entry) => entry.replace(/\/?>$/, '/>')).join('') ?? '';

  const textLevel = (n: number) =>
    `<a:lvl${n}pPr marL="0" algn="l"><a:defRPr sz="1100"><a:solidFill><a:schemeClr val="tx1"/></a:solidFill><a:latin typeface="+mn-lt"/></a:defRPr></a:lvl${n}pPr>`;
  const textStyle = [1, 2, 3, 4, 5].map(textLevel).join('');

  const files: PptxFiles = {
    contentTypes: '',
    presentation:
      `<p:presentation ${ROOT_NS}><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>` +
      `<p:sldIdLst><p:sldId id="256" r:id="rId2"/></p:sldIdLst>` +
      `<p:sldSz cx="${Math.round(page.width * EMU_PER_PX)}" cy="${Math.round(page.height * EMU_PER_PX)}"/>` +
      `<p:defaultTextStyle>${textStyle}</p:defaultTextStyle></p:presentation>`,
    presentationRels: rels(
      `<Relationship Id="rId1" Type="${REL_TYPE}/slideMaster" Target="slideMasters/slideMaster1.xml"/>` +
        `<Relationship Id="rId2" Type="${REL_TYPE}/slide" Target="slides/slide1.xml"/>`
    ),
    slides: new Map([
      [
        'ppt/slides/slide1.xml',
        `<p:sld ${ROOT_NS}><p:cSld><p:spTree>${EMPTY_TREE}${keepTextSize(page.shapes)}</p:spTree></p:cSld></p:sld>`,
      ],
    ]),
    slideRels: new Map([
      [
        'ppt/slides/_rels/slide1.xml.rels',
        rels(
          `${entries}<Relationship Id="ttLayout" Type="${REL_TYPE}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>`
        ),
      ],
    ]),
    slideLayouts: new Map([
      [
        'ppt/slideLayouts/slideLayout1.xml',
        `<p:sldLayout ${ROOT_NS} type="blank"><p:cSld><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld></p:sldLayout>`,
      ],
    ]),
    slideLayoutRels: new Map([
      [
        'ppt/slideLayouts/_rels/slideLayout1.xml.rels',
        rels(`<Relationship Id="rId1" Type="${REL_TYPE}/slideMaster" Target="../slideMasters/slideMaster1.xml"/>`),
      ],
    ]),
    slideMasters: new Map([
      [
        'ppt/slideMasters/slideMaster1.xml',
        `<p:sldMaster ${ROOT_NS}><p:cSld><p:spTree>${EMPTY_TREE}</p:spTree></p:cSld>${COLOR_MAP}` +
          `<p:txStyles><p:titleStyle/><p:bodyStyle/><p:otherStyle>${textStyle}</p:otherStyle></p:txStyles></p:sldMaster>`,
      ],
    ]),
    slideMasterRels: new Map([
      [
        'ppt/slideMasters/_rels/slideMaster1.xml.rels',
        rels(
          `<Relationship Id="rId1" Type="${REL_TYPE}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/>` +
            `<Relationship Id="rId2" Type="${REL_TYPE}/theme" Target="../theme/theme1.xml"/>`
        ),
      ],
    ]),
    themes: new Map([['ppt/theme/theme1.xml', parts.theme]]),
    media: parts.media,
    charts: parts.charts,
    chartRels: parts.chartRels,
    chartStyles: parts.chartStyles,
    chartColors: parts.chartColors,
    diagramDrawings: parts.diagramDrawings,
  };
  const presentation = renderer.buildPresentation(files, { lazySlides: true });
  const slide = await layOutSlide(renderer, presentation, 0, fonts, pictures);
  // Whatever lies under the shapes (cells, for example) has to show through.
  slide.element.style.background = 'transparent';
  slide.element.style.boxShadow = 'none';
  return slide;
}

/** A chart on its own, filling the page. */
export const chartFrame = (relationshipId: string, width: number, height: number) =>
  '<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="2" name="Chart"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr>' +
  `<p:xfrm><a:off x="0" y="0"/><a:ext cx="${Math.round(width * EMU_PER_PX)}" cy="${Math.round(height * EMU_PER_PX)}"/></p:xfrm>` +
  '<a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">' +
  `<c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" r:id="${relationshipId}"/>` +
  '</a:graphicData></a:graphic></p:graphicFrame>';

/** Font names a drawing or chart mentions. */
export function drawingFontNames(xml: string): string[] {
  return [...xml.matchAll(/\btypeface="([^"+][^"]*)"/g)].map((match) => match[1].replace(/&amp;/g, '&'));
}

/** The two fonts of a theme. (It also lists one for every script on earth.) */
export function themeFontNames(xml: string): string[] {
  return [...xml.matchAll(/<a:latin\b[^>]*\btypeface="([^"+][^"]*)"/g)].map((match) => match[1].replace(/&amp;/g, '&'));
}
