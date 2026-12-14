import { marked } from 'marked';

/**
 * One document stylesheet for the live preview AND the PDF.
 *
 * The PDF is laid out inside our own page, where Tailwind's preflight reset
 * flattens headings, removes list bullets and zeroes margins. Every rule here
 * is scoped under `.md-doc` and is unlayered, so it beats preflight (which
 * lives in a cascade layer) without `!important`, and never leaks into the site.
 *
 * The sheet starts with its own small reset, so it looks the same whether it
 * runs inside the page (PDF render) or inside a shadow root (live preview,
 * where preflight does not reach).
 *
 * Sizes are in pt: the PDF engine lays content out at 96 CSS px per inch on
 * paper, so 11pt here is 11pt in the PDF.
 */

export const DOC_CLASS = 'md-doc';

/** Elements that never show and must not count as "the first block". */
const HIDDEN = 'style, link, meta, title, script, template';

function buildDocCss(s: string): string {
  return `
${s} {
  font-family: "Segoe UI", system-ui, -apple-system, "Helvetica Neue", Roboto, Arial, sans-serif;
  font-size: 11pt;
  line-height: 1.5;
  color: #1c1c1c;
  background: #ffffff;
  letter-spacing: normal;
  word-spacing: normal;
  text-align: left;
  text-transform: none;
  text-indent: 0;
  white-space: normal;
  overflow-wrap: break-word;
  font-kerning: normal;
  font-variant-numeric: normal;
  -webkit-text-size-adjust: 100%;
}
${s} *, ${s} *::before, ${s} *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
  border: 0 solid;
}

/* Headings: a clear scale, tight leading, space above more than below. */
${s} h1, ${s} h2, ${s} h3, ${s} h4, ${s} h5, ${s} h6 {
  font-weight: 700;
  line-height: 1.25;
  color: #111111;
  letter-spacing: -0.005em;
  text-wrap: balance;
  break-after: avoid;
  page-break-after: avoid;
}
${s} h1 { font-size: 22pt; margin: 20pt 0 8pt; letter-spacing: -0.015em; }
${s} h2 { font-size: 16pt; margin: 18pt 0 8pt; padding-bottom: 6pt; border-bottom: 1px solid #d9dde3; }
${s} h3 { font-size: 13.5pt; margin: 15pt 0 5pt; }
${s} h4 { font-size: 12pt; margin: 13pt 0 4pt; }
${s} h5 { font-size: 11pt; margin: 12pt 0 4pt; }
${s} h6 { font-size: 10pt; margin: 12pt 0 4pt; color: #555b65; text-transform: uppercase; letter-spacing: 0.05em; }

/* Body text */
${s} p { margin: 0 0 8pt; text-wrap: pretty; }
${s} strong, ${s} b { font-weight: 700; }
${s} em, ${s} i, ${s} cite, ${s} dfn { font-style: italic; }
${s} del, ${s} s, ${s} strike { text-decoration: line-through; }
${s} u, ${s} ins { text-decoration: underline; }
${s} mark { background: #fff1a8; color: inherit; padding: 0 0.1em; }
${s} small { font-size: 80%; }
${s} sub, ${s} sup { font-size: 75%; line-height: 0; position: relative; vertical-align: baseline; }
${s} sub { bottom: -0.25em; }
${s} sup { top: -0.5em; }
${s} abbr[title] { text-decoration: underline dotted; }
${s} a { color: #1a4fb4; text-decoration: underline; text-underline-offset: 0.15em; text-decoration-thickness: 1px; }

/* Lists: visible bullets and numbers, nested styles change by level. */
${s} ul, ${s} ol { margin: 0 0 8pt; padding-left: 1.7em; }
${s} ul { list-style: disc outside; }
${s} ol { list-style: decimal outside; }
${s} ul ul { list-style-type: circle; }
${s} ul ul ul { list-style-type: square; }
${s} ol ol { list-style-type: lower-alpha; }
${s} ol ol ol { list-style-type: lower-roman; }
${s} li { display: list-item; margin: 0 0 3pt; text-wrap: pretty; }
${s} li > ul, ${s} li > ol { margin: 3pt 0 0; }
${s} li > p { margin: 0 0 4pt; }

/* Task lists: "- [ ]" and "- [x]" become boxes hanging where the bullet was. */
${s} li:has(> input[type="checkbox"]:first-child),
${s} li:has(> p:first-child > input[type="checkbox"]:first-child) { list-style: none; }
${s} li > input[type="checkbox"]:first-child,
${s} li > p:first-child > input[type="checkbox"]:first-child {
  width: 0.85em;
  height: 0.85em;
  margin: 0 0.45em 0 -1.3em;
  vertical-align: -0.08em;
}

/* Definition lists */
${s} dl { margin: 0 0 8pt; }
${s} dt { font-weight: 700; margin-top: 4pt; }
${s} dd { margin: 0 0 4pt 1.7em; }

/* Quotes */
${s} blockquote {
  margin: 0 0 8pt;
  padding: 2pt 0 2pt 12pt;
  border-left: 3px solid #c9d0d9;
  color: #444b55;
}
${s} blockquote > :last-child { margin-bottom: 0; }
${s} blockquote blockquote { margin-top: 4pt; }

/* Code: monospace, long lines wrap instead of running off the page. */
${s} code, ${s} kbd, ${s} samp, ${s} pre {
  font-family: ui-monospace, "Cascadia Mono", Consolas, "SFMono-Regular", Menlo, "Liberation Mono", monospace;
  font-variant-ligatures: none;
}
${s} code, ${s} kbd, ${s} samp { font-size: 0.88em; }
${s} :not(pre) > code {
  background: #f1f3f5;
  border: 1px solid #e2e5e9;
  border-radius: 3px;
  padding: 0.05em 0.3em;
}
${s} kbd {
  background: #f7f8fa;
  border: 1px solid #c9ced6;
  border-bottom-width: 2px;
  border-radius: 3px;
  padding: 0 0.3em;
}
${s} pre {
  margin: 0 0 10pt;
  padding: 7pt 9pt;
  background: #f5f6f8;
  border: 1px solid #e2e5e9;
  border-radius: 4px;
  font-size: 9pt;
  line-height: 1.45;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  word-break: normal;
  tab-size: 4;
  color: #1c1c1c;
}
${s} pre code {
  font-size: inherit;
  background: none;
  border: 0;
  border-radius: 0;
  padding: 0;
  white-space: inherit;
}

/* Tables (GitHub style): ruled cells, shaded header, light striping. */
${s} table {
  width: 100%;
  margin: 0 0 10pt;
  /* Separate borders: html2canvas draws collapsed borders doubled and gappy. */
  border-collapse: separate;
  border-spacing: 0;
  border-top: 1px solid #cdd3da;
  border-left: 1px solid #cdd3da;
  text-indent: 0;
  font-size: 10pt;
  line-height: 1.4;
}
${s} th, ${s} td {
  border: 0;
  border-right: 1px solid #cdd3da;
  border-bottom: 1px solid #cdd3da;
  padding: 4pt 7pt;
  vertical-align: top;
  overflow-wrap: anywhere;
  text-wrap: pretty;
}
${s} th { font-weight: 700; background: #eef1f4; color: #111111; }
${s} th:not([align]) { text-align: left; }
${s} td { font-variant-numeric: tabular-nums; }
${s} tbody tr:nth-child(even) > td { background: #f8f9fb; }
${s} caption { caption-side: bottom; font-size: 9pt; color: #555b65; padding-top: 4pt; text-align: left; }

/* Rules, pictures, figures */
${s} hr { height: 0; margin: 14pt 0; border: 0; border-top: 1px solid #cdd3da; color: inherit; }
${s} img, ${s} svg, ${s} video, ${s} canvas { max-width: 100%; height: auto; vertical-align: middle; }
${s} img, ${s} video { display: block; margin: 4pt 0; }
${s} figure { margin: 0 0 10pt; }
${s} figcaption { font-size: 9pt; color: #555b65; margin-top: 3pt; }
${s} details > summary { font-weight: 700; }

/* Manual page break: "\\pagebreak" on its own line (Markdown) or class="page-break". */
${s} .page-break { display: block; height: 0; margin: 0; border: 0; break-after: page; page-break-after: always; }

/* The very first and last visible blocks sit flush with the page margins. */
${s} > :not(${HIDDEN}):not(:not(${HIDDEN}) ~ *) { margin-top: 0; }
${s} > :last-child { margin-bottom: 0; }
`;
}

/**
 * Markdown document styles. Scoped under `.md-doc` with normal specificity,
 * so they beat Tailwind preflight and any leftover inline-free markup.
 */
export const MARKDOWN_DOC_CSS = buildDocCss(`.${DOC_CLASS}`);

/**
 * The same look for the HTML tool, but at zero class specificity (`:where`),
 * so the person's own <style> rules and inline styles still win. It still
 * beats Tailwind preflight, because preflight sits in a cascade layer.
 */
export const HTML_DOC_CSS = buildDocCss(`:where(.${DOC_CLASS})`);

/**
 * Preview-only touches for things the PDF renderer draws itself
 * (html2canvas paints its own grey checkbox with a dark tick), so the
 * preview matches the PDF. Layout is unaffected.
 */
export const DOC_PREVIEW_CSS = `
.${DOC_CLASS} input[type="checkbox"] {
  appearance: none;
  -webkit-appearance: none;
  display: inline-block;
  background: #dedede;
  border: 1px solid #a5a5a5;
  border-radius: 3px;
  vertical-align: -0.08em;
}
.${DOC_CLASS} input[type="checkbox"]:checked {
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'%3E%3Cpath d='M3.5 8.5l3 3 6-7' fill='none' stroke='%232a2a2a' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round'/%3E%3C/svg%3E");
  background-size: 100% 100%;
}
.${DOC_CLASS} a { cursor: default; }
`;

/* ------------------------------------------------------------------ */
/* Rendering helpers shared by the preview and the PDF                 */
/* ------------------------------------------------------------------ */

const PAGE_BREAK_LINE = /^ {0,3}(?:\\pagebreak|\\newpage|-{3,}\s*page\s*break\s*-{3,}|<!--\s*page\s*break\s*-->)\s*$/i;
const FENCE = /^\s{0,3}(`{3,}|~{3,})/;
const PAGE_BREAK_HTML = '<div class="page-break" style="break-after:page;page-break-after:always"></div>';

/**
 * Turn manual page-break lines into a page-break block, leaving code blocks alone.
 * Accepted on a line of their own: `\pagebreak`, `\newpage`, `---pagebreak---`, `<!-- pagebreak -->`.
 */
function insertPageBreaks(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  let fence: string | null = null;
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(FENCE);
    if (m) {
      const marker = m[1];
      if (fence === null) fence = marker;
      else if (marker[0] === fence[0] && marker.length >= fence.length) fence = null;
      continue;
    }
    if (fence === null && PAGE_BREAK_LINE.test(lines[i])) {
      lines[i] = `\n${PAGE_BREAK_HTML}\n`;
    }
  }
  return lines.join('\n');
}

/** Markdown (GitHub flavour: tables, task lists, strikethrough) to HTML. */
export function markdownToHtml(markdown: string): string {
  return marked.parse(insertPageBreaks(markdown), { async: false, gfm: true });
}

const DANGEROUS_TAGS = 'script, noscript, iframe, frame, frameset, object, embed, applet, base, meta, portal';
const URL_ATTRS = ['href', 'src', 'xlink:href', 'action', 'formaction', 'srcdoc', 'data'];

/**
 * Remove anything that could run code (scripts, frames, on* handlers,
 * javascript: links) before the HTML is placed in the page. Styles,
 * pictures and links stay. Browser only.
 */
export function stripActiveContent(html: string): string {
  const template = document.createElement('template');
  template.innerHTML = html;
  const root = template.content;
  root.querySelectorAll(DANGEROUS_TAGS).forEach((el) => el.remove());
  root.querySelectorAll('*').forEach((el) => {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith('on')) {
        el.removeAttribute(attr.name);
      } else if (URL_ATTRS.includes(name) && /^\s*(?:javascript|vbscript|data:text\/html)/i.test(attr.value)) {
        el.removeAttribute(attr.name);
      }
    }
  });
  return template.innerHTML;
}

/* ------------------------------------------------------------------ */
/* Pasted HTML pages                                                   */
/* ------------------------------------------------------------------ */

const KEYFRAME_SELECTOR = /^(from|to|\d+(\.\d+)?%)$/i;

/**
 * Scope a page's CSS to the document: every rule is prefixed with `.md-doc`
 * so it can't restyle the site, and `html` / `body` / `:root` rules land on
 * the wrapper that stands in for the page's <body>.
 */
function scopeCss(css: string): string {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  return clean.replace(/(^|[{}])([^{}@]+?)\{/g, (match, lead: string, selectors: string) => {
    const scoped = selectors
      .split(',')
      .map((part) => {
        const sel = part.trim();
        if (!sel || KEYFRAME_SELECTOR.test(sel)) return part;
        const mapped = sel.replace(/^(?::root|html)(?:\s+body)?(?![\w-])/i, '[data-doc-body]').replace(/^body(?![\w-])/i, '[data-doc-body]');
        return ` .${DOC_CLASS} ${mapped}`;
      })
      .join(',');
    return `${lead}${scoped} {`;
  });
}

/** Elements that never count as a page's visible content. */
const NON_CONTENT = new Set(['STYLE', 'SCRIPT', 'LINK', 'META', 'TITLE', 'NOSCRIPT', 'TEMPLATE']);

/**
 * The PDF page supplies the margins, so the page's own framing (body padding,
 * a centred max-width container, card shadows) is removed. Only spacing is
 * touched; colours, fonts and layout inside stay as written.
 */
const PAGE_FRAME_CSS = `
.${DOC_CLASS} [data-doc-body] { background: transparent !important; }
.${DOC_CLASS} [data-page-frame] {
  max-width: none !important; width: auto !important; min-height: 0 !important;
  margin: 0 !important; padding: 0 !important;
  border: 0 !important; border-radius: 0 !important; box-shadow: none !important;
}
`;

/**
 * Prepare a pasted HTML page (fragment or full document) for the preview
 * and the PDF: keep its <style> rules (scoped), stand a wrapper in for
 * <body>, and strip the page-frame spacing so the chosen margin is the only
 * white space around the content. Call before stripActiveContent. Browser only.
 */
export function prepareHtmlDocument(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const css = Array.from(doc.querySelectorAll('style'))
    .map((s) => scopeCss(s.textContent ?? ''))
    .join('\n');
  doc.querySelectorAll('style, link, meta, title').forEach((el) => el.remove());

  const wrapper = doc.createElement('div');
  wrapper.setAttribute('data-doc-body', '');
  const bodyClass = doc.body.getAttribute('class');
  const bodyStyle = doc.body.getAttribute('style');
  if (bodyClass) wrapper.setAttribute('class', bodyClass);
  if (bodyStyle) wrapper.setAttribute('style', bodyStyle);
  wrapper.append(...Array.from(doc.body.childNodes));

  // Mark the chain of single wrappers (body > .container > .card …) as page framing.
  let frame: Element = wrapper;
  for (let depth = 0; depth < 6; depth++) {
    frame.setAttribute('data-page-frame', '');
    const kids = Array.from(frame.children).filter((el) => !NON_CONTENT.has(el.tagName));
    const hasText = Array.from(frame.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
    if (kids.length !== 1 || hasText) break;
    const only = kids[0];
    // Stop at real content (a table, list, heading…); only plain boxes are frames.
    if (!['DIV', 'MAIN', 'ARTICLE', 'SECTION', 'CENTER'].includes(only.tagName)) break;
    frame = only;
  }

  return `<style>${css}\n${PAGE_FRAME_CSS}</style>${wrapper.outerHTML}`;
}
