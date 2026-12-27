/**
 * Preset settings a tool can be opened with.
 *
 * Intent landing pages (e.g. /compress-image-to-100kb) render the same tool
 * component as the main tool page, passing a preset so the visitor's search
 * intent is already applied. Every tool component accepts an optional
 * `preset` prop of its matching type and treats it as initial state only:
 * the visitor can still change everything.
 */

export interface ImageEditorPreset {
  /** Target maximum output size in KB (e.g. 100 for "under 100 KB"). */
  targetKB?: number;
  format?: "image/jpeg" | "image/png" | "image/webp";
  /** Output dimensions in px; both set means an exact size (e.g. passport 600×600). */
  width?: number;
  height?: number;
  /** Crop aspect ratio (width / height). */
  aspect?: number;
  /** Skip straight to compress-only when the intent is purely about size. */
  mode?: "compress" | "resize" | "crop";
}

export interface FormatConverterPreset {
  /** Source format hint shown in copy, e.g. "HEIC", "PNG". */
  from?: string;
  to?: "image/jpeg" | "image/png" | "image/webp";
}

export interface BatchPreset {
  quality?: number;
  format?: "image/jpeg" | "image/png" | "image/webp";
  maxDimension?: number;
}

export interface ImageToPdfPreset {
  pageSize?: "a4" | "letter" | "a3" | "a5";
  orientation?: "portrait" | "landscape";
}

export interface PdfCompressPreset {
  /** 10–90; lower is smaller. */
  quality?: number;
  /** Target size label used in copy, e.g. "under 1 MB". */
  targetLabel?: string;
}

export interface PdfSplitPreset {
  mode?: "each" | "ranges" | "pick";
  ranges?: string;
}

export interface PdfRotatePreset {
  degrees?: 90 | 180 | 270;
}

export interface SignPdfPreset {
  /** How the signature is made when the tool opens. */
  start?: "draw" | "type" | "photo";
}

export interface PdfToImagesPreset {
  type?: "image/jpeg" | "image/png";
  dpi?: "96" | "150" | "300";
}

export type ToolPreset =
  | ImageEditorPreset
  | FormatConverterPreset
  | BatchPreset
  | ImageToPdfPreset
  | PdfCompressPreset
  | PdfSplitPreset
  | PdfRotatePreset
  | SignPdfPreset
  | PdfToImagesPreset;
