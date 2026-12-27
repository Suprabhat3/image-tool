import {
  FileText,
  Layers,
  Zap,
  FileType,
  Scissors,
  RotateCw,
  Hash,
  PenLine,
  FileOutput,
  FileImage,
  Lock,
  LockOpen,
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
          "Convert Microsoft Word documents to PDFs that look like the original. Pages, margins, headers and footers, columns, tables, pictures and charts are kept, and the conversion runs entirely on your device, so contracts, resumes and reports stay private.",
        howTo: [
          "Drop a .docx file, or choose one from your device.",
          "Select Convert to PDF. The document’s own paper size and margins are used.",
          "Check the page preview, then download your PDF.",
        ],
        faqs: [
          { q: "Does it preserve formatting?", a: "Yes, closely. Page size, margins, headers and footers, columns, lists, tables, pictures, text boxes and charts are kept, and fonts saved inside the file are used. If a font is missing from both the file and your device, a similar one is used, so a line or page break can shift slightly." },
          { q: "Can I select and search the text?", a: "Yes. Words can be selected, copied and searched, and web links still work. Text inside charts is part of the picture." },
          { q: "What happens to tracked changes?", a: "They appear as if accepted, without markup. Accept or reject them in Word first if you need a different result." },
          { q: "Can I convert older .doc files?", a: "Not directly. Open the file in Word, LibreOffice or Google Docs, save it as .docx, then convert that copy." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-to-word", "/pdf-merge", "/pdf-compress"],
      },
      {
        href: "/ppt-to-pdf",
        title: "PPT to PDF",
        description: "Turn .pptx slides into a PDF that looks the same.",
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
          "Turn a PowerPoint presentation into a PDF you can share with anyone, no PowerPoint needed. Each slide becomes one page with its design, pictures, tables and charts, made privately on your device.",
        howTo: [
          "Drop a .pptx file.",
          "Select Convert to PDF. Each slide becomes one page, at the slide’s own size.",
          "Check the preview, then download your PDF.",
        ],
        faqs: [
          { q: "Will the PDF look like my slides?", a: "Yes, closely. Layout, colours, pictures, tables and charts are kept, and fonts saved inside the file are used. If a font is missing from both the file and your device, a similar one is used, and some special effects can look slightly different. Animations and videos become still pictures." },
          { q: "Can I select and search the text?", a: "Yes. Words can be selected, copied and searched, and web links in your text still work." },
          { q: "Can I convert older .ppt files?", a: "Not directly. Open the file in PowerPoint, LibreOffice or Google Slides, save it as .pptx, then convert that copy." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/docs-to-pdf", "/excel-to-pdf", "/pdf-compress"],
      },
      {
        href: "/excel-to-pdf",
        title: "Excel to PDF",
        description: "Turn spreadsheets into PDFs that keep their look.",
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
          "Turn Excel workbooks and CSV files into PDFs for invoices, reports and statements. Colours, borders, column widths, merged cells, pictures and charts are kept, and everything is processed on your device so sensitive numbers never touch a server.",
        howTo: [
          "Drop an .xlsx, .xls or .csv file.",
          "Keep the page layout saved in the file, or pick the paper size and direction yourself.",
          "Select Convert to PDF, check the preview, then download.",
        ],
        faqs: [
          { q: "Are all sheets converted?", a: "Yes, every visible sheet is included in order. Hidden and empty sheets are left out." },
          { q: "Is the formatting kept?", a: "Yes for .xlsx files: fonts, colours, borders, sizes, number formats, table styles, pictures and charts, plus print settings such as the print area and repeated title rows. Some conditional formatting that uses formulas is not applied. Older .xls files keep values, sizes and merged cells only, and .csv files have no formatting to keep." },
          { q: "What if my sheet is too wide for the page?", a: "It is shrunk to fit the page width. Extremely wide sheets continue on extra pages, so nothing is cut off." },
          { q: "Can I select and search the text?", a: "Yes. Words and numbers in the cells can be selected, copied and searched." },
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
          "Paste HTML or load an .html file and get a PDF of the rendered page, with your markup and inline styles applied. Everything is rendered locally in your browser.",
        howTo: [
          "Paste your HTML, or load an .html file.",
          "Pick the paper size and page direction.",
          "Select Convert to PDF, check the preview, then download.",
        ],
        faqs: [
          { q: "Does it support CSS?", a: "Inline styles and embedded <style> blocks are supported. External stylesheets referenced by URL may not load depending on their CORS settings." },
          { q: "Can I select text in the PDF?", a: "No. Pages are saved as images of the rendered content, so text can't be selected or searched." },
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
          "Paste Markdown, or load a .md file.",
          "Pick the paper size and page direction.",
          "Select Convert to PDF, check the preview, then download.",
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
        description: "Turn photos into one PDF.",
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
          "Turn photos, receipts or scans into one tidy PDF. Put the pages in order, choose the paper size, check the preview, then download. Your images are processed on this device and never uploaded.",
        howTo: [
          "Choose one or more images (JPG, PNG, WebP or iPhone photos).",
          "Put the pages in order with the arrows and pick a paper size.",
          "Check the preview and download your PDF.",
        ],
        faqs: [
          { q: "How many images can I add?", a: "There’s no set limit. Your device does the work, so dozens of photos are fine; very large batches take longer on older phones." },
          { q: "Can I put several images on one page?", a: "Yes. Open “Layout, margins and original quality”, choose Several per page, then set how many images go in each row." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/scan-to-pdf", "/pdf-merge", "/pdf-compress"],
      },
      {
        href: "/scan-to-pdf",
        title: "Scan to PDF",
        description: "Scan pages with your camera.",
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
          "Scan paper documents with your phone or laptop camera and save them as one PDF. No scanner or app needed. Reorder, rotate or remove pages before you download; the photos stay on your device.",
        howTo: [
          "Open the camera, or upload photos of your pages.",
          "Take a photo of each page, then tap Done.",
          "Reorder or rotate pages, choose A4 or Letter, and download the PDF.",
        ],
        faqs: [
          { q: "Does it work on my phone?", a: "Yes. It uses the back camera on phones and tablets. If the camera is blocked, allow it from the icon next to the web address, or upload photos instead." },
          { q: "Can I fix a sideways or out-of-order page?", a: "Yes. Each page has a rotate button and arrows to move it earlier or later, and you can remove a page and undo it." },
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
    description: "Sign, split, merge, rotate, and annotate your PDFs.",
    tools: [
      {
        href: "/sign-pdf",
        title: "Sign PDF",
        description: "Add your signature, a date or text.",
        icon: PenLine,
        color: "text-blue-600",
        bg: "bg-blue-100",
        category: "pdf",
        badge: "Sign Documents",
        seoTitle: "Sign PDF Online — Free, No Upload",
        seoDescription:
          "Add your signature to a PDF free in your browser. Draw, type or photograph it, then add the date. The document never leaves your device.",
        keywords: ["sign pdf", "add signature to pdf", "sign pdf online free", "e-sign pdf", "sign pdf without uploading"],
        longDescription:
          "Put your signature on a contract, form or letter without printing it or handing it to a website. Draw it, type it or photograph it on paper, place it on any page, and add a date or a line of text. Both the document and your signature stay on this device.",
        howTo: [
          "Drop a PDF, then draw, type or photograph your signature.",
          "Move it into place and set its size. Add the date or other text if you need it.",
          "Select Finish PDF, check the preview, then download the signed copy.",
        ],
        faqs: [
          { q: "Is my signature uploaded or saved?", a: "No. Your signature and your PDF stay in this browser tab's memory and are gone when you close it. Nothing is sent to a server." },
          { q: "Is this a digital signature with a certificate?", a: "No. It adds a picture of your signature to the page, like signing a printed copy and scanning it. It doesn't add a certificate that proves who signed or that the file hasn't changed since. If you were asked for a certificate-based or qualified signature, you need a service that issues one." },
          { q: "Will it be accepted?", a: "That depends on your country, the type of document and who receives it. Many everyday forms and agreements accept a picture of a signature, but some don't. If it matters, ask the recipient first." },
          { q: "Can I put my initials on every page?", a: "Yes. Place them once, then select Put on every page. You can still adjust each page on its own." },
          { q: "Can I sign a password-protected PDF?", a: "Not while it's locked. Remove the password with the Unlock PDF tool first, then sign the unlocked copy. You can add a password again afterwards with Protect PDF." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-merge", "/scan-to-pdf", "/pdf-compress"],
      },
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
          "Combine contracts, invoices, chapters or scans into a single PDF. Add as many files as you need, put them in the right order, and merge, all on your device with zero uploads.",
        howTo: [
          "Drop two or more PDF files.",
          "Put them in order with the up and down arrows, or drag them on a computer.",
          "Select Merge PDFs, check the preview, then download the merged PDF.",
        ],
        faqs: [
          { q: "Is there a file size limit?", a: "No fixed limit — merging happens in your browser's memory, so very large files are only constrained by your device." },
          { q: "Can I merge password-protected PDFs?", a: "Not while they're locked. Remove each password with the Unlock PDF tool first, then merge the unlocked copies." },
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
          "Drop a PDF to see all of its pages.",
          "Pick pages by tapping them, type ranges like 1-3, 8, or split every page.",
          "Select Split PDF, then download one file or all of them as a ZIP.",
        ],
        faqs: [
          { q: "Can I extract multiple ranges at once?", a: "Yes. Type ranges like 1-3, 6-9. Each range becomes its own PDF, or choose One PDF under Output options to keep them together." },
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
          "Fix upside-down or sideways scans, turn single pages or all of them at once, move pages into a new order, or remove pages you don't need, with a thumbnail of every page.",
        howTo: [
          "Drop a PDF to see a thumbnail of every page.",
          "Turn pages left or right, move them, or remove the ones you don't need.",
          "Select Create updated PDF, check the preview, then download.",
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
          "Add page numbers to any PDF, plus an optional header or footer line. Pick the position and the first number, and leave a cover page unnumbered if you need to. Everything happens on your device.",
        howTo: [
          "Drop a PDF file.",
          "Choose where the numbers go and the first number.",
          "Select Add page numbers, check the preview, then download.",
        ],
        faqs: [
          { q: "Can I skip the first page?", a: "Yes. Under Cover page, choose Leave blank: page 1 gets no number and the count starts on page 2." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-rotate", "/pdf-merge", "/pdf-split"],
      },
    ],
  },
  {
    id: "protect",
    title: "Protect & Unlock",
    description: "Add a password to a PDF, or remove one you know.",
    tools: [
      {
        href: "/protect-pdf",
        title: "Protect PDF",
        description: "Add a password to a PDF.",
        icon: Lock,
        color: "text-indigo-600",
        bg: "bg-indigo-100",
        category: "pdf",
        badge: "Password Protection",
        seoTitle: "Password Protect PDF — Free, No Upload",
        seoDescription:
          "Add a password to a PDF free in your browser, with 256-bit AES encryption. The file and the password never leave your device.",
        keywords: ["password protect pdf", "protect pdf", "encrypt pdf", "lock pdf with password", "add password to pdf"],
        longDescription:
          "Lock a PDF so it only opens with a password you choose, before you email a payslip, an ID scan or a contract. The file is encrypted with 256-bit AES on this device, so neither the document nor the password is sent anywhere.",
        howTo: [
          "Drop a PDF, or choose one from your device.",
          "Type a password. Select Show to check it for typing mistakes.",
          "Select Protect PDF, then download the locked copy.",
        ],
        faqs: [
          { q: "What happens if I forget the password?", a: "The protected copy can't be opened, and we can't recover it because we never see the password. Your original file isn't changed, so keep it somewhere safe." },
          { q: "How strong is the protection?", a: "It uses 256-bit AES, the strongest encryption the PDF format offers. The weak point is the password itself: a short or common one can be guessed by a computer. Use at least 12 characters, or four unrelated words." },
          { q: "Will the other person be able to open it?", a: "Yes, if they have the password and a PDF reader from about the last ten years, such as Adobe Acrobat Reader, Chrome, Edge or Preview. Send the password separately, for example by phone or in a different app." },
          { q: "Can I only stop people from printing or copying?", a: "Not with this tool. PDF has settings for that, but they are a request that some apps ignore, so they don't really protect anything. A password to open the file does." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/unlock-pdf", "/sign-pdf", "/pdf-compress"],
      },
      {
        href: "/unlock-pdf",
        title: "Unlock PDF",
        description: "Remove a password you know.",
        icon: LockOpen,
        color: "text-lime-700",
        bg: "bg-lime-100",
        category: "pdf",
        badge: "Remove Password",
        seoTitle: "Unlock PDF — Remove a Password Free",
        seoDescription:
          "Remove the password from a PDF you can open, free in your browser. The file and its password never leave your device.",
        keywords: ["unlock pdf", "remove password from pdf", "pdf password remover", "remove pdf restrictions", "unlock bank statement pdf"],
        longDescription:
          "Save a copy of a PDF that opens without its password, so you don't have to type it each time you open a bank statement or payslip. It also removes limits on printing, copying and editing. Type the password once; it stays on this device, like the file.",
        howTo: [
          "Drop a locked PDF, or choose one from your device.",
          "Type its password. If the PDF only limits printing or copying, you don't need one.",
          "Select Unlock PDF, then download the open copy.",
        ],
        faqs: [
          { q: "Can it unlock a PDF if I don't know the password?", a: "No. This tool doesn't guess or crack passwords. If a PDF needs one to open, you have to know it. Ask the person or company that sent the file." },
          { q: "Why does my PDF open freely but won't let me print or copy?", a: "Its author set limits on what readers can do. This tool can remove those without a password. Only do that if the document is yours or you have permission." },
          { q: "Does unlocking change the pages?", a: "No. Text, images, links and form fields stay as they were. The exception is a certificate-based digital signature: it will show as invalid in the new copy, so keep the original too." },
          { q: "Is my password sent anywhere?", a: "No. It's used by your browser on this device and is gone when you close the tab. That matters, because banks often use the same password for every statement." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/protect-pdf", "/pdf-merge", "/pdf-compress"],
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
          "Shrink PDFs full of photos or scanned pages so they fit email and upload limits. The images inside are recompressed on your device; text and drawings are left as they are, so text-only PDFs won't get much smaller.",
        howTo: [
          "Drop a PDF file.",
          "Choose Smallest file, Balanced or Best quality.",
          "Select Compress PDF, compare the sizes, then download the smaller file.",
        ],
        faqs: [
          { q: "Will text stay sharp?", a: "Yes. Text, fonts and drawings are not touched; only photos and scanned images inside the PDF are recompressed." },
          { q: "Why didn't my PDF get smaller?", a: "Only photos and scanned pages stored as JPEG images can be shrunk. PDFs that are mostly text, or whose images are already compressed, have little to gain. The tool tells you when this happens and won't hand you a bigger file without saying so." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-merge", "/pdf-split", "/image-editor"],
      },
      {
        href: "/pdf-to-jpg",
        title: "PDF to JPG",
        description: "Save pages as JPG or PNG images.",
        icon: FileImage,
        color: "text-rose-600",
        bg: "bg-rose-100",
        category: "pdf",
        badge: "Pages to Images",
        seoTitle: "PDF to JPG Converter — Free, No Upload",
        seoDescription:
          "Convert PDF pages to JPG or PNG images free in your browser. Pick pages and size, then download one image or a ZIP. Nothing is uploaded.",
        keywords: ["pdf to jpg", "pdf to image", "convert pdf to jpg", "pdf to jpeg", "save pdf as image"],
        longDescription:
          "Turn the pages of a PDF into pictures you can post, message or put in a presentation. Convert every page or only the ones you pick, as JPG or PNG, in a size for email, screens or printing. The pages are drawn on this device, so the document is never uploaded.",
        howTo: [
          "Drop a PDF, or choose one from your device.",
          "Pick JPG or PNG and a size. To convert only some pages, choose Pick pages and tap them.",
          "Select Convert, then download one image, or all of them as a ZIP.",
        ],
        faqs: [
          { q: "Should I choose JPG or PNG?", a: "JPG suits most uses: the files are smaller and open everywhere. Choose PNG for pages with small text, line drawings or screenshots, where JPG can leave faint smudges around the edges." },
          { q: "Which size should I pick?", a: "Standard (150 DPI) looks good on screens. An A4 page becomes about 1240 × 1754 pixels. Choose Large (300 DPI) for printing, or Small (96 DPI) when the files must be light enough to email." },
          { q: "Does this pull the original photos out of the PDF?", a: "No. It makes a picture of each whole page, including its text, drawings and photos, as you see it on screen." },
          { q: "Can I convert a password-protected PDF?", a: "Unlock it first with the Unlock PDF tool. You need to know its password." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/pdf-converter", "/pdf-split", "/image-editor"],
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
          "Turn read-only PDFs back into editable Word documents. The text of each page is extracted into a .docx file you can open in Word or Google Docs, all on your device. Layout, images and tables are not carried over.",
        howTo: [
          "Drop a PDF file.",
          "Select Convert to Word. Each page's text is extracted on this device.",
          "Download the .docx file and tidy the formatting.",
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
        description: "Compress, resize or crop.",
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
          "Make a photo smaller for an upload form, resize it to exact pixels, or crop it to a shape. Pick a size limit such as 100 KB or 200 KB and the editor does the rest, then compare before and after. Everything runs on your device, so your photos stay private.",
        howTo: [
          "Choose an image, or paste one from your clipboard.",
          "Pick what you need: Make it smaller, Resize or Crop.",
          "Compare before and after, then download.",
        ],
        faqs: [
          { q: "How do I get my photo under 100 KB or 200 KB?", a: "Choose Make it smaller and pick the limit. The editor saves at your starting quality and, if the file is still too big, lowers the quality step by step until it fits. If it still can’t fit, make the image smaller under Resize and try again." },
          { q: "Which formats are supported?", a: "You can open JPG, PNG, WebP, GIF and iPhone HEIC photos, and save as JPG, PNG or WebP. JPG is best for photos; PNG keeps transparency." },
          PRIVACY_FAQ,
        ],
        related: ["/batch-process", "/format-converter", "/compare"],
      },
      {
        href: "/batch-process",
        title: "Batch Processing",
        description: "Compress many images at once.",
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
          "Compress, shrink or convert a whole set of images in one go. Choose the format and quality once, check each file’s new size, then download them one by one or all together as a ZIP. Processing happens on your device.",
        howTo: [
          "Choose or drop all your images at once.",
          "Pick the format, quality and, if you like, a maximum pixel size.",
          "Download single files, or everything as a ZIP.",
        ],
        faqs: [
          { q: "How many images can I process?", a: "There’s no set limit. Your device does the work, so very large batches take longer on older phones." },
          { q: "Can I change the settings and run it again?", a: "Yes. Your images stay in the list: change any setting and press Process again." },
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
        description: "Convert JPG, PNG and WebP.",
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
          "Convert an image between JPG, PNG and WebP. Use JPG to send photos anywhere, PNG to keep transparency, or WebP for smaller files on the web. iPhone HEIC photos open too. The conversion happens on your device.",
        howTo: [
          "Choose an image in any common format, including iPhone HEIC.",
          "Pick the format you need: JPG, PNG or WebP.",
          "Compare the result and download it.",
        ],
        faqs: [
          { q: "Why convert to WebP?", a: "WebP files are usually smaller than JPG or PNG at similar quality, so pages load faster. Some older programs can’t open them; choose JPG if you’re not sure." },
          { q: "Will converting to JPG remove transparency?", a: "Yes. JPG has no transparency, so see-through areas become white. Choose PNG or WebP to keep them." },
          PRIVACY_FAQ,
          FREE_FAQ,
        ],
        related: ["/image-editor", "/batch-process", "/compare"],
      },
      {
        href: "/compare",
        title: "Compare Slider",
        description: "Compare two images.",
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
          "Put an original and an edited image in one frame and drag the divider to see exactly what changed. Useful for checking compression quality before you send or publish. Both images stay on your device.",
        howTo: [
          "Add the original image.",
          "Add the edited version, or choose both at once.",
          "Drag the divider, or use the arrow keys, to compare.",
        ],
        faqs: [
          { q: "Do both images need the same size?", a: "No. Both are fitted inside the same frame, but images with the same shape line up best." },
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
      "Free online PDF tools: sign, merge, split, compress, lock or unlock, turn pages into JPG, and convert Word, Excel, PPT and images to PDF — no uploads.",
    keywords: ["pdf tools online", "free pdf editor", "sign pdf", "merge pdf", "compress pdf", "convert to pdf", "pdf to jpg", "pdf tools no upload"],
    intro:
      "Convert documents, spreadsheets, presentations, and images to PDF, or edit existing PDFs — sign, merge, split, rotate, compress, number pages, add or remove a password, and save pages as images. Everything is processed locally in your browser, which makes these tools safe for contracts and confidential paperwork.",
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
