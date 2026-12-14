/**
 * File-type helpers shared by every tool's drop area.
 * One place decides what a tool accepts, how a rejection is explained, and
 * how iPhone HEIC photos are converted before any tool sees them.
 */

export type AcceptKind = "image" | "pdf" | "word" | "excel" | "powerpoint" | "html" | "markdown" | "any";

interface KindInfo {
  label: string;
  extensions: string[];
  mimes: string[];
}

export const KINDS: Record<Exclude<AcceptKind, "any">, KindInfo> = {
  image: {
    label: "images (JPG, PNG, WebP, GIF, HEIC)",
    extensions: [".jpg", ".jpeg", ".png", ".webp", ".gif", ".bmp", ".avif", ".heic", ".heif"],
    mimes: ["image/"],
  },
  pdf: { label: "PDF files", extensions: [".pdf"], mimes: ["application/pdf"] },
  word: {
    label: "Word documents (.docx)",
    extensions: [".docx", ".doc"],
    mimes: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/msword",
    ],
  },
  excel: {
    label: "Excel or CSV files",
    extensions: [".xlsx", ".xls", ".csv"],
    mimes: [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv",
    ],
  },
  powerpoint: {
    label: "PowerPoint files (.pptx)",
    extensions: [".pptx"],
    mimes: ["application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  },
  html: { label: "HTML files", extensions: [".html", ".htm"], mimes: ["text/html"] },
  markdown: { label: "Markdown files", extensions: [".md", ".markdown", ".txt"], mimes: ["text/markdown", "text/plain"] },
};

export function fileMatches(file: File, kind: AcceptKind): boolean {
  if (kind === "any") return true;
  const info = KINDS[kind];
  const name = file.name.toLowerCase();
  if (info.extensions.some((ext) => name.endsWith(ext))) return true;
  return info.mimes.some((m) => (m.endsWith("/") ? file.type.startsWith(m) : file.type === m));
}

export function acceptAttribute(kinds: AcceptKind[]): string | undefined {
  if (kinds.includes("any")) return undefined;
  return kinds
    .flatMap((k) => {
      const info = KINDS[k as Exclude<AcceptKind, "any">];
      return [...info.extensions, ...info.mimes.map((m) => (m.endsWith("/") ? `${m}*` : m))];
    })
    .join(",");
}

export function describeKinds(kinds: AcceptKind[]): string {
  if (kinds.includes("any")) return "any file";
  const labels = kinds.map((k) => KINDS[k as Exclude<AcceptKind, "any">].label);
  return labels.length === 1 ? labels[0] : `${labels.slice(0, -1).join(", ")} or ${labels.at(-1)}`;
}

/** What kind of file is this, for routing a dropped file to the right tools. */
export function detectKind(file: File): AcceptKind | null {
  for (const kind of Object.keys(KINDS) as Exclude<AcceptKind, "any">[]) {
    if (fileMatches(file, kind)) return kind;
  }
  return null;
}

export function isHeic(file: File): boolean {
  const name = file.name.toLowerCase();
  return file.type === "image/heic" || file.type === "image/heif" || name.endsWith(".heic") || name.endsWith(".heif");
}

/**
 * Converts iPhone HEIC/HEIF photos to JPEG so every image tool can read them.
 * Other files pass through untouched. The converter is loaded only when needed.
 */
export async function normalizeImageFile(file: File): Promise<File> {
  if (!isHeic(file)) return file;
  const { default: heic2any } = await import("heic2any");
  const result = await heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
  const blob = Array.isArray(result) ? result[0] : result;
  const name = file.name.replace(/\.(heic|heif)$/i, ".jpg");
  return new File([blob], name, { type: "image/jpeg", lastModified: file.lastModified });
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB";
  const k = 1024;
  if (bytes < k * k) return `${Math.max(1, Math.round(bytes / k))} KB`;
  if (bytes < k * k * k) return `${(bytes / (k * k)).toFixed(bytes < 10 * k * k ? 2 : 1)} MB`;
  return `${(bytes / (k * k * k)).toFixed(2)} GB`;
}

export function percentSaved(before: number, after: number): number {
  if (before <= 0) return 0;
  return Math.round(((before - after) / before) * 100);
}
