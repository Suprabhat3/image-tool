import {
  FileText,
  Layers,
  Zap,
  FileType,
  Scissors,
  RotateCw,
  Hash,
  FileOutput,
  Presentation,
  Sheet,
  Code,
  FileCode,
  Camera,
  Repeat,
  SlidersHorizontal,
  Image as ImageIcon,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

export interface ToolFaq {
  q: string;
  a: string;
}

export interface ToolCard {
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
  color: string;
  bg: string;
  /** Category the tool belongs to. */
  category: "image" | "pdf";
  /** Badge shown above the H1 on the tool page. */
  badge: string;
  /** <title> used in search results (without site suffix). */
  seoTitle: string;
  /** Meta description (~150 chars, includes primary keyword). */
  seoDescription: string;
  keywords: string[];
  /** Indexable intro paragraph rendered on the tool page. */
  longDescription: string;
  /** "How it works" steps rendered on the tool page. */
  howTo: string[];
  faqs: ToolFaq[];
  /** hrefs of hand-picked related tools (same-category tools fill the rest). */
  related: string[];
}

export interface ToolCategory {
  id: string;
  title: string;
  description: string;
  tools: ToolCard[];
}

export interface CategoryPageInfo {
  href: string;
  category: "image" | "pdf" | "all";
  label: string;
  seoTitle: string;
  seoDescription: string;
  keywords: string[];
  intro: string;
  faqs: ToolFaq[];
}

const PRIVACY_FAQ: ToolFaq = {
  q: "Are my files uploaded to a server?",
  a: "No. Every tool on this site runs entirely in your browser using JavaScript and WebAssembly. Your files never leave your device, which makes it safe for confidential documents and personal photos.",
};

const FREE_FAQ: ToolFaq = {
  q: "Is this tool free to use?",
  a: "Yes, completely free with no sign-up, no watermarks, and no file limits. Because processing happens on your device, there are no server costs to pass on to you.",
};

export const pdfToolCategories: ToolCategory[] = [
  {
    id: "convert",
    title: "Convert to PDF",
    description: "Turn documents, spreadsheets, and markup into PDF files.",
    tools: [
      {
        href: "/docs-to-pdf",
        title: "Word to PDF",
        description: "Convert .docx documents.",
        icon: FileType,
        color: "text-emerald-500",
        bg: "bg-emerald-100",
        category: "pdf",
        badge: "Document Conversion",
        seoTitle: "Word to PDF Converter — Free & Private",
        seoDescription:
          "Convert Word (.docx) documents to PDF free in your browser. No uploads, no watermarks — your files never leave your device.",
        keywords: ["word to pdf", "docx to pdf", "convert word to pdf free", "docx to pdf converter online"],
        longDescription:
          "Convert Microsoft Word documents to clean, shareable PDFs in seconds. The conversion runs entirely on your device, so contracts, resumes, and reports stay private while keeping their formatting intact.",
        howTo: [
          "Drop a .docx file into the upload area or click to browse.",
          "Preview the converted document.",
          "Click Download to save your PDF.",
        ],
        faqs: [
          { q: "Does it preserve formatting?", a: "Headings, paragraphs, lists, and basic tables are preserved. Very complex layouts with embedded objects may render slightly differently." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-to-word", "/pdf-merge", "/pdf-compress"],
      },
      {
        href: "/ppt-to-pdf",
        title: "PPT to PDF",
        description: "Convert .pptx presentations.",
        icon: Presentation,
        color: "text-orange-500",
        bg: "bg-orange-100",
        category: "pdf",
        badge: "Presentation Conversion",
        seoTitle: "PowerPoint to PDF Converter — Free & Private",
        seoDescription:
          "Convert PowerPoint (.pptx) presentations to PDF for free, directly in your browser. No uploads, no sign-up — slides stay on your device.",
        keywords: ["ppt to pdf", "pptx to pdf", "powerpoint to pdf converter", "convert presentation to pdf"],
        longDescription:
          "Turn PowerPoint presentations into PDFs you can share with anyone — no PowerPoint required on the recipient's side. Each slide becomes a PDF page, converted privately on your device.",
        howTo: [
          "Drop a .pptx file into the upload area.",
          "Wait a moment while slides are rendered.",
          "Download the finished PDF.",
        ],
        faqs: [
          { q: "Are animations preserved?", a: "PDF is a static format, so animations and transitions are flattened — each slide is exported as it appears in its final state." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/docs-to-pdf", "/excel-to-pdf", "/pdf-compress"],
      },
      {
        href: "/excel-to-pdf",
        title: "Excel to PDF",
        description: "Convert spreadsheets.",
        icon: Sheet,
        color: "text-green-600",
        bg: "bg-green-100",
        category: "pdf",
        badge: "Spreadsheet Conversion",
        seoTitle: "Excel to PDF Converter — Free & Private",
        seoDescription:
          "Convert Excel (.xlsx) spreadsheets to PDF free in your browser. No uploads — financial data and reports stay on your device.",
        keywords: ["excel to pdf", "xlsx to pdf", "spreadsheet to pdf converter", "convert excel to pdf free"],
        longDescription:
          "Convert Excel workbooks into print-ready PDFs. Ideal for invoices, reports, and financial statements — the data is processed locally, so sensitive numbers never touch a server.",
        howTo: [
          "Drop an .xlsx file into the upload area.",
          "Each sheet is laid out as PDF pages automatically.",
          "Download your PDF.",
        ],
        faqs: [
          { q: "Are all sheets converted?", a: "Yes, every sheet in the workbook is included in the output PDF in order." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/docs-to-pdf", "/ppt-to-pdf", "/pdf-merge"],
      },
      {
        href: "/html-to-pdf",
        title: "HTML to PDF",
        description: "Render HTML as PDF.",
        icon: Code,
        color: "text-indigo-500",
        bg: "bg-indigo-100",
        category: "pdf",
        badge: "Markup Conversion",
        seoTitle: "HTML to PDF Converter — Free & Private",
        seoDescription:
          "Convert HTML code or files to PDF free in your browser. Renders your markup with styling — no uploads, no server round-trips.",
        keywords: ["html to pdf", "convert html to pdf", "html to pdf converter online free", "webpage to pdf"],
        longDescription:
          "Paste HTML or upload an .html file and get a rendered PDF that respects your markup and inline styles. Everything is rendered locally in your browser.",
        howTo: [
          "Paste your HTML or upload an .html file.",
          "Preview the rendered output.",
          "Download the PDF.",
        ],
        faqs: [
          { q: "Does it support CSS?", a: "Inline styles and embedded <style> blocks are supported. External stylesheets referenced by URL may not load depending on their CORS settings." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/markdown-to-pdf", "/docs-to-pdf", "/pdf-compress"],
      },
      {
        href: "/markdown-to-pdf",
        title: "Markdown to PDF",
        description: "Convert Markdown files.",
        icon: FileCode,
        color: "text-slate-600",
        bg: "bg-slate-100",
        category: "pdf",
        badge: "Markup Conversion",
        seoTitle: "Markdown to PDF Converter — Free & Private",
        seoDescription:
          "Convert Markdown (.md) files or text to styled PDF free in your browser. Great for docs and READMEs — no uploads required.",
        keywords: ["markdown to pdf", "md to pdf", "convert markdown to pdf", "markdown to pdf converter online"],
        longDescription:
          "Turn Markdown notes, documentation, and READMEs into cleanly typeset PDFs. Headings, lists, code blocks, and tables are styled automatically — all rendered on your device.",
        howTo: [
          "Paste Markdown or upload a .md file.",
          "Check the live preview.",
          "Download the styled PDF.",
        ],
        faqs: [
          { q: "Which Markdown syntax is supported?", a: "Standard Markdown plus common GitHub-flavored extensions such as tables, fenced code blocks, and task lists." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/html-to-pdf", "/docs-to-pdf", "/pdf-merge"],
      },
      {
        href: "/pdf-converter",
        title: "Images to PDF",
        description: "Combine images into PDF.",
        icon: FileText,
        color: "text-blue-500",
        bg: "bg-blue-100",
        category: "pdf",
        badge: "Image Conversion",
        seoTitle: "Images to PDF Converter — JPG & PNG to PDF Free",
        seoDescription:
          "Combine JPG, PNG, and WEBP images into a single PDF free in your browser. Reorder pages before export — photos never leave your device.",
        keywords: ["jpg to pdf", "image to pdf", "png to pdf converter", "combine images into pdf", "photos to pdf"],
        longDescription:
          "Merge multiple photos or scans into one polished PDF. Drag to reorder pages, then export — perfect for receipts, homework, and ID documents, processed entirely offline in your browser.",
        howTo: [
          "Drop one or more images (JPG, PNG, WEBP).",
          "Drag thumbnails to set the page order.",
          "Download the combined PDF.",
        ],
        faqs: [
          { q: "How many images can I add?", a: "There's no hard limit — it depends on your device's memory. Dozens of typical photos work without issue." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/scan-to-pdf", "/pdf-merge", "/pdf-compress"],
      },
      {
        href: "/scan-to-pdf",
        title: "Scan to PDF",
        description: "Camera or photo scans.",
        icon: Camera,
        color: "text-stone-600",
        bg: "bg-stone-100",
        category: "pdf",
        badge: "Document Scanning",
        seoTitle: "Scan to PDF — Free Document Scanner in Your Browser",
        seoDescription:
          "Scan documents to PDF with your camera or photos, free in your browser. Capture, adjust, and export — scans never leave your device.",
        keywords: ["scan to pdf", "document scanner online", "camera to pdf", "scan documents to pdf free"],
        longDescription:
          "Use your device's camera to capture documents and export them as a PDF — no scanner hardware or app install needed. Captures are processed locally for complete privacy.",
        howTo: [
          "Allow camera access or upload photos of your document.",
          "Capture each page and review the previews.",
          "Download all pages as a single PDF.",
        ],
        faqs: [
          { q: "Does it work on mobile?", a: "Yes — it works great on phones, using the rear camera for sharp document captures." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-converter", "/pdf-merge", "/pdf-compress"],
      },
    ],
  },
  {
    id: "edit",
    title: "Edit & Organize",
    description: "Split, merge, rotate, and annotate your PDFs.",
    tools: [
      {
        href: "/pdf-merge",
        title: "Merge PDFs",
        description: "Combine multiple PDFs.",
        icon: Layers,
        color: "text-purple-500",
        bg: "bg-purple-100",
        category: "pdf",
        badge: "Combine Documents",
        seoTitle: "Merge PDF Files — Free PDF Combiner, No Upload",
        seoDescription:
          "Merge multiple PDF files into one document free in your browser. Drag to reorder, then download — files never leave your device.",
        keywords: ["merge pdf", "combine pdf files", "pdf merger free", "join pdf online", "merge pdf without upload"],
        longDescription:
          "Combine contracts, invoices, chapters, or scans into a single PDF. Add as many files as you need, drag them into the right order, and merge — all locally, with zero uploads.",
        howTo: [
          "Drop two or more PDF files.",
          "Drag files to arrange their order.",
          "Click Merge and download the combined PDF.",
        ],
        faqs: [
          { q: "Is there a file size limit?", a: "No fixed limit — merging happens in your browser's memory, so very large files are only constrained by your device." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-split", "/pdf-compress", "/pdf-rotate"],
      },
      {
        href: "/pdf-split",
        title: "Split PDF",
        description: "Extract pages or ranges.",
        icon: Scissors,
        color: "text-rose-500",
        bg: "bg-rose-100",
        category: "pdf",
        badge: "Extract Pages",
        seoTitle: "Split PDF — Extract Pages from PDF Free",
        seoDescription:
          "Split a PDF or extract specific pages and ranges free in your browser. No uploads, no watermarks — documents stay on your device.",
        keywords: ["split pdf", "extract pages from pdf", "pdf splitter free", "separate pdf pages online"],
        longDescription:
          "Pull out exactly the pages you need — a single page, a range, or several ranges at once. Splitting runs locally in your browser, so confidential documents stay confidential.",
        howTo: [
          "Drop a PDF file.",
          "Select the pages or ranges to extract.",
          "Download the new PDF(s).",
        ],
        faqs: [
          { q: "Can I extract multiple ranges at once?", a: "Yes — select any combination of individual pages and ranges and export them together or as separate files." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-merge", "/pdf-rotate", "/pdf-compress"],
      },
      {
        href: "/pdf-rotate",
        title: "Rotate & Reorder",
        description: "Rearrange PDF pages.",
        icon: RotateCw,
        color: "text-cyan-600",
        bg: "bg-cyan-100",
        category: "pdf",
        badge: "Organize Pages",
        seoTitle: "Rotate & Reorder PDF Pages — Free & Private",
        seoDescription:
          "Rotate, reorder, or delete PDF pages free in your browser. Fix sideways scans in seconds — no uploads, no sign-up.",
        keywords: ["rotate pdf", "reorder pdf pages", "rearrange pdf", "rotate pdf pages free online"],
        longDescription:
          "Fix upside-down scans, rotate individual pages, drag pages into a new order, or remove pages you don't need — with a live thumbnail view of your whole document.",
        howTo: [
          "Drop a PDF file to see page thumbnails.",
          "Rotate, drag to reorder, or delete pages.",
          "Download the updated PDF.",
        ],
        faqs: [
          { q: "Can I rotate just one page?", a: "Yes — rotation is per page, so you can fix a single sideways scan without touching the rest of the document." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-split", "/pdf-merge", "/pdf-page-numbers"],
      },
      {
        href: "/pdf-page-numbers",
        title: "Page Numbers",
        description: "Headers, footers, numbering.",
        icon: Hash,
        color: "text-violet-500",
        bg: "bg-violet-100",
        category: "pdf",
        badge: "Annotate Documents",
        seoTitle: "Add Page Numbers to PDF — Free & Private",
        seoDescription:
          "Add page numbers, headers, and footers to a PDF free in your browser. Choose position and style — no uploads required.",
        keywords: ["add page numbers to pdf", "pdf page numbers", "pdf header footer", "number pdf pages online free"],
        longDescription:
          "Stamp professional page numbers, headers, or footers onto any PDF. Pick the position, format, and starting number — applied instantly on your device.",
        howTo: [
          "Drop a PDF file.",
          "Choose position, format, and starting number.",
          "Download the numbered PDF.",
        ],
        faqs: [
          { q: "Can I skip the first page?", a: "Yes — you can choose which page numbering starts on, which is handy for cover pages." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-rotate", "/pdf-merge", "/pdf-split"],
      },
    ],
  },
  {
    id: "optimize",
    title: "Optimize & Export",
    description: "Compress PDFs or export content to other formats.",
    tools: [
      {
        href: "/pdf-compress",
        title: "Compress PDF",
        description: "Reduce file size.",
        icon: Zap,
        color: "text-amber-500",
        bg: "bg-amber-100",
        category: "pdf",
        badge: "Reduce File Size",
        seoTitle: "Compress PDF — Reduce PDF File Size Free",
        seoDescription:
          "Compress PDF files free in your browser and shrink them for email or upload limits. No server uploads — documents stay on your device.",
        keywords: ["compress pdf", "reduce pdf file size", "pdf compressor free", "shrink pdf online", "compress pdf without losing quality"],
        longDescription:
          "Shrink oversized PDFs to fit email attachment and portal upload limits. Compression is performed locally, so you get smaller files without ever exposing their contents.",
        howTo: [
          "Drop a PDF file.",
          "Pick a compression level.",
          "Compare sizes and download the smaller PDF.",
        ],
        faqs: [
          { q: "Will text stay sharp?", a: "Yes — text and vector content are preserved; compression mainly optimizes embedded images." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-merge", "/pdf-split", "/image-editor"],
      },
      {
        href: "/pdf-to-word",
        title: "PDF to Word",
        description: "Extract text to DOCX.",
        icon: FileOutput,
        color: "text-teal-600",
        bg: "bg-teal-100",
        category: "pdf",
        badge: "Export Content",
        seoTitle: "PDF to Word Converter — Free PDF to DOCX",
        seoDescription:
          "Convert PDF to editable Word (.docx) free in your browser. Extract text and structure — no uploads, no email required.",
        keywords: ["pdf to word", "pdf to docx", "convert pdf to word free", "pdf to word converter online"],
        longDescription:
          "Turn read-only PDFs back into editable Word documents. Text and basic structure are extracted into a .docx file you can open in Word or Google Docs — all processed on your device.",
        howTo: [
          "Drop a PDF file.",
          "Text and structure are extracted automatically.",
          "Download the .docx file.",
        ],
        faqs: [
          { q: "Does it work with scanned PDFs?", a: "It extracts embedded text. Scanned PDFs that are pure images have no text layer, so those pages can't be converted to editable text." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/docs-to-pdf", "/pdf-split", "/pdf-compress"],
      },
    ],
  },
];

export const imageToolCategories: ToolCategory[] = [
  {
    id: "edit",
    title: "Edit & Compress",
    description: "Crop, resize, and optimize your images.",
    tools: [
      {
        href: "/image-editor",
        title: "Image Editor",
        description: "Crop, compress, resize.",
        icon: ImageIcon,
        color: "text-primary",
        bg: "bg-primary/10",
        category: "image",
        badge: "Edit & Compress",
        seoTitle: "Compress & Resize Images Online — Free Image Editor",
        seoDescription:
          "Compress, crop, and resize images free in your browser. Shrink photos up to 90% with no visible quality loss — no uploads, 100% private.",
        keywords: ["compress image", "image compressor", "resize image online", "crop image", "reduce image size free", "compress jpg", "compress png"],
        longDescription:
          "Crop, resize, and radically compress images with a live before/after preview. Everything runs on your device, so photos stay private while shrinking enough for websites, forms, and email.",
        howTo: [
          "Drop an image or click Select Image.",
          "Crop, resize, and set the compression level.",
          "Compare before/after and download the result.",
        ],
        faqs: [
          { q: "How much smaller will my image get?", a: "Typically 60–90% smaller depending on the source. The live preview lets you find the sweet spot between size and quality." },
          { q: "Which formats are supported?", a: "JPEG, PNG, and WebP — you can also convert between them while compressing." },
          PRIVACY_FAQ,
        ],
        related: ["/batch-process", "/format-converter", "/compare"],
      },
      {
        href: "/batch-process",
        title: "Batch Processing",
        description: "Process many images at once.",
        icon: Layers,
        color: "text-blue-500",
        bg: "bg-blue-100",
        category: "image",
        badge: "Bulk Processing",
        seoTitle: "Batch Image Compressor — Compress Multiple Images Free",
        seoDescription:
          "Compress and convert multiple images at once, free in your browser. Bulk resize and download as ZIP — no uploads, no limits.",
        keywords: ["batch image compressor", "compress multiple images", "bulk image resize", "batch convert images online free"],
        longDescription:
          "Compress, resize, or convert dozens of images in one go and download everything as a ZIP. Ideal for product photos and galleries — processed in parallel on your device.",
        howTo: [
          "Drop multiple images at once.",
          "Set compression, size, or format options for the whole batch.",
          "Download all results as a ZIP file.",
        ],
        faqs: [
          { q: "How many images can I process?", a: "There's no imposed limit — batches of 50+ typical photos work fine on most devices." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/image-editor", "/format-converter", "/pdf-converter"],
      },
    ],
  },
  {
    id: "convert",
    title: "Convert & Compare",
    description: "Change formats and preview quality side by side.",
    tools: [
      {
        href: "/format-converter",
        title: "Format Converter",
        description: "JPG, PNG, WEBP.",
        icon: Repeat,
        color: "text-emerald-500",
        bg: "bg-emerald-100",
        category: "image",
        badge: "Format Conversion",
        seoTitle: "Image Format Converter — JPG, PNG & WebP Free",
        seoDescription:
          "Convert images between JPG, PNG, and WebP free in your browser. Modernize photos to WebP or make PNGs email-friendly — no uploads.",
        keywords: ["webp converter", "png to jpg", "jpg to webp", "convert image format online free", "png to webp"],
        longDescription:
          "Switch images between JPEG, PNG, and WebP in one click. Convert to WebP for faster websites or back to JPG/PNG for maximum compatibility — locally and instantly.",
        howTo: [
          "Drop an image in any common format.",
          "Choose the target format and quality.",
          "Download the converted image.",
        ],
        faqs: [
          { q: "Why convert to WebP?", a: "WebP files are typically 25–35% smaller than JPEG at the same visual quality, which makes pages load faster." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/image-editor", "/batch-process", "/compare"],
      },
      {
        href: "/compare",
        title: "Compare Slider",
        description: "Before/after slider.",
        icon: SlidersHorizontal,
        color: "text-purple-500",
        bg: "bg-purple-100",
        category: "image",
        badge: "Quality Check",
        seoTitle: "Image Compare Slider — Before & After Comparison",
        seoDescription:
          "Compare two images side by side with an interactive before/after slider, free in your browser. Perfect for checking compression quality.",
        keywords: ["image compare slider", "before after image comparison", "compare two images online", "image quality comparison tool"],
        longDescription:
          "Load two versions of an image and drag a slider to inspect the differences pixel by pixel. Great for verifying compression quality or comparing edits — no uploads involved.",
        howTo: [
          "Drop the original and the modified image.",
          "Drag the slider to compare them.",
          "Zoom in to inspect fine detail.",
        ],
        faqs: [
          { q: "Do both images need the same size?", a: "They're aligned automatically, but images with matching dimensions give the most accurate comparison." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/image-editor", "/format-converter", "/batch-process"],
      },
    ],
  },
];

export const pdfTools = pdfToolCategories.flatMap((c) => c.tools);
export const imageTools = imageToolCategories.flatMap((c) => c.tools);
export const allTools = [...imageTools, ...pdfTools];

export function getTool(href: string): ToolCard | undefined {
  return allTools.find((t) => t.href === href);
}

/** Hand-picked related tools first, padded with same-category tools. */
export function getRelatedTools(href: string, count = 3): ToolCard[] {
  const tool = getTool(href);
  if (!tool) return [];
  const picked = tool.related
    .map((h) => getTool(h))
    .filter((t): t is ToolCard => Boolean(t));
  const fill = allTools.filter(
    (t) => t.category === tool.category && t.href !== href && !tool.related.includes(t.href)
  );
  return [...picked, ...fill].slice(0, count);
}

export const categoryPages: CategoryPageInfo[] = [
  {
    href: "/tools",
    category: "all",
    label: "All Tools",
    seoTitle: "All Tools — Free Online Image & PDF Tools",
    seoDescription:
      "Browse every free tool: compress and convert images, merge, split, and compress PDFs, and more. 100% in-browser — your files never leave your device.",
    keywords: ["free online tools", "image tools", "pdf tools", "file converter online", "browser tools no upload"],
    intro:
      "Every tool on this site runs entirely in your browser — nothing is uploaded, nothing is stored, and nothing costs money. Pick a category or jump straight into a tool.",
    faqs: [
      PRIVACY_FAQ,
      FREE_FAQ,
      { q: "Do I need to create an account?", a: "No. Every tool works instantly without sign-up, email, or installation." },
    ],
  },
  {
    href: "/image-tools",
    category: "image",
    label: "Image Tools",
    seoTitle: "Free Image Tools — Compress, Convert & Edit Online",
    seoDescription:
      "Free online image tools: compress, crop, resize, batch process, convert JPG/PNG/WebP, and compare quality — all in your browser with zero uploads.",
    keywords: ["image tools online", "free image compressor", "image converter", "batch image processing", "crop resize image online"],
    intro:
      "Compress photos for the web, convert between JPG, PNG, and WebP, process entire folders in one batch, or inspect quality with a before/after slider. Every image tool runs on your device, so your photos never leave your browser.",
    faqs: [
      { q: "Will compressing reduce my image quality?", a: "You control the trade-off with a quality slider and a live before/after preview — most photos shrink 60–90% with no visible difference." },
      { q: "Can I process many images at once?", a: "Yes — the Batch Processing tool compresses, resizes, or converts whole sets of images and packages them as a ZIP." },
      PRIVACY_FAQ,
    ],
  },
  {
    href: "/pdf-tools",
    category: "pdf",
    label: "PDF Tools",
    seoTitle: "Free PDF Tools — Merge, Split, Compress & Convert Online",
    seoDescription:
      "Free online PDF tools: merge, split, rotate, compress, add page numbers, and convert Word, Excel, PPT, HTML, images and more to PDF — no uploads.",
    keywords: ["pdf tools online", "free pdf editor", "merge pdf", "compress pdf", "convert to pdf", "pdf tools no upload"],
    intro:
      "Convert documents, spreadsheets, presentations, and images to PDF, or edit existing PDFs — merge, split, rotate, compress, and number pages. Everything is processed locally in your browser, which makes these tools safe for contracts and confidential paperwork.",
    faqs: [
      { q: "Are these PDF tools really private?", a: "Yes — unlike most online PDF sites, files are processed by JavaScript in your browser and are never uploaded to any server." },
      { q: "Can I convert Office documents to PDF?", a: "Yes — Word (.docx), Excel (.xlsx), and PowerPoint (.pptx) converters are included, plus HTML, Markdown, and image-to-PDF tools." },
      PRIVACY_FAQ,
    ],
  },
];

export function getCategoryPage(href: string): CategoryPageInfo | undefined {
  return categoryPages.find((c) => c.href === href);
}

export const popularTools: ToolCard[] = [
  pdfTools.find((t) => t.href === "/docs-to-pdf")!,
  pdfTools.find((t) => t.href === "/pdf-merge")!,
  pdfTools.find((t) => t.href === "/pdf-compress")!,
  imageTools.find((t) => t.href === "/batch-process")!,
  imageTools.find((t) => t.href === "/format-converter")!,
  pdfTools.find((t) => t.href === "/pdf-converter")!,
];
