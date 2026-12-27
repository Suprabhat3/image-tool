import {
  imageToolCategories,
  pdfToolCategories,
  imageTools,
  pdfTools,
  allTools,
  getTool,
  type ToolCard,
} from "@/lib/tools-config";
import type { AcceptKind } from "@/utils/files";

export type DrawerKey = "image" | "pdf";

/** Short index-tab label for each sub-group of a drawer. */
const GROUP_TAB: Record<string, string> = {
  "image:edit": "Edit",
  "image:convert": "Convert",
  "pdf:convert": "To PDF",
  "pdf:edit": "Organize",
  "pdf:protect": "Protect",
  "pdf:optimize": "Optimize",
};

export interface DrawerInfo {
  key: DrawerKey;
  label: string;
  href: string;
  blurb: string;
  tools: ToolCard[];
}

export const DRAWERS: Record<DrawerKey, DrawerInfo> = {
  image: {
    key: "image",
    label: "Image tools",
    href: "/image-tools",
    blurb: "Compress, crop, resize and convert photos.",
    tools: imageTools,
  },
  pdf: {
    key: "pdf",
    label: "PDF tools",
    href: "/pdf-tools",
    blurb: "Sign, merge, split, compress, lock and convert to and from PDF.",
    tools: pdfTools,
  },
};

/** The index-tab word shown on a tool's card ("To PDF", "Organize"…). */
export function groupTab(tool: ToolCard): string {
  const cats = tool.category === "image" ? imageToolCategories : pdfToolCategories;
  const cat = cats.find((c) => c.tools.some((t) => t.href === tool.href));
  return (cat && GROUP_TAB[`${tool.category}:${cat.id}`]) ?? (tool.category === "image" ? "Image" : "PDF");
}

/** The search phrase printed in typewriter on each index card. */
export function keywordHint(tool: ToolCard): string {
  return tool.keywords[0] ?? tool.title.toLowerCase();
}

function haystack(tool: ToolCard): string {
  return [tool.title, tool.description, groupTab(tool), ...tool.keywords].join(" ").toLowerCase();
}

/**
 * Every word of the query must appear in the tool's title, description or
 * keywords. Title matches rank first. An empty query returns every tool.
 */
export function searchTools(query: string, tools: ToolCard[] = allTools): ToolCard[] {
  const words = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!words.length) return tools;
  const scored = tools
    .map((tool, i) => {
      const hay = haystack(tool);
      if (!words.every((w) => hay.includes(w))) return null;
      const title = tool.title.toLowerCase();
      const score = words.reduce((s, w) => s + (title.includes(w) ? 2 : 0) + (title.startsWith(w) ? 1 : 0), 0);
      return { tool, score, i };
    })
    .filter((x): x is { tool: ToolCard; score: number; i: number } => x !== null);
  scored.sort((a, b) => b.score - a.score || a.i - b.i);
  return scored.map((s) => s.tool);
}

// ---------------------------------------------------------------------------
// Routing a dropped file to the tools that fit it
// ---------------------------------------------------------------------------

/** What each tool does, phrased as the choice a visitor makes. */
const CHOICE_LABEL: Record<string, string> = {
  "/image-editor": "Compress, crop or resize",
  "/batch-process": "Compress or resize them all at once",
  "/format-converter": "Change the format (JPG, PNG, WebP)",
  "/compare": "Compare two versions side by side",
  "/pdf-converter": "Turn into a PDF",
  "/scan-to-pdf": "Scan pages into a PDF",
  "/sign-pdf": "Add your signature",
  "/pdf-merge": "Join into one PDF",
  "/pdf-split": "Take out some pages",
  "/pdf-rotate": "Rotate, reorder or delete pages",
  "/pdf-page-numbers": "Add page numbers",
  "/pdf-compress": "Make the file smaller",
  "/pdf-to-jpg": "Turn pages into JPG or PNG images",
  "/protect-pdf": "Add a password",
  "/unlock-pdf": "Remove the password",
  "/pdf-to-word": "Turn into an editable Word file",
  "/docs-to-pdf": "Turn into a PDF",
  "/excel-to-pdf": "Turn into a PDF",
  "/ppt-to-pdf": "Turn into a PDF",
  "/html-to-pdf": "Turn into a PDF",
  "/markdown-to-pdf": "Turn into a PDF",
};

export function choiceLabel(tool: ToolCard): string {
  return CHOICE_LABEL[tool.href] ?? tool.title;
}

type FileKind = Exclude<AcceptKind, "any">;

export const KIND_NOUN: Record<FileKind, [string, string]> = {
  image: ["an image", "images"],
  pdf: ["a PDF", "PDFs"],
  word: ["a Word document", "Word documents"],
  excel: ["a spreadsheet", "spreadsheets"],
  powerpoint: ["a PowerPoint file", "PowerPoint files"],
  html: ["an HTML file", "HTML files"],
  markdown: ["a Markdown or text file", "Markdown or text files"],
};

/** Tools that fit a kind of file, best first, given how many files there are. */
export function toolsForKind(kind: FileKind, count: number): ToolCard[] {
  const pick = (hrefs: string[]) => hrefs.map((h) => getTool(h)).filter((t): t is ToolCard => Boolean(t));
  switch (kind) {
    case "image":
      if (count === 1) return pick(["/image-editor", "/format-converter", "/pdf-converter", "/batch-process"]);
      if (count === 2) return pick(["/batch-process", "/pdf-converter", "/compare", "/format-converter"]);
      return pick(["/batch-process", "/pdf-converter", "/format-converter"]);
    case "pdf":
      return count > 1
        ? pick(["/pdf-merge", "/pdf-compress"])
        : pick(["/pdf-compress", "/sign-pdf", "/pdf-split", "/pdf-rotate", "/pdf-to-jpg", "/pdf-page-numbers", "/protect-pdf", "/unlock-pdf", "/pdf-to-word", "/pdf-merge"]);
    case "word":
      return pick(["/docs-to-pdf"]);
    case "excel":
      return pick(["/excel-to-pdf"]);
    case "powerpoint":
      return pick(["/ppt-to-pdf"]);
    case "html":
      return pick(["/html-to-pdf"]);
    case "markdown":
      return pick(["/markdown-to-pdf"]);
  }
}

/** First sentence of a tool's long description, for index cards. */
export function firstSentence(tool: ToolCard): string {
  const text = tool.longDescription;
  const end = text.indexOf(". ");
  return end === -1 ? text : text.slice(0, end + 1);
}

/** First clause only, for one-line rows on phones and in search results. */
export function shortLine(tool: ToolCard): string {
  return tool.longDescription.split(/[.—]/)[0].trim();
}
