"use client";

import React, { useCallback, useId, useMemo, useState } from "react";
import Cropper, { type Area } from "react-easy-crop";
import { Loader2, Lock, LockOpen, X } from "lucide-react";
import { toast } from "@/components/Toaster";
import { cn } from "@/lib/cn";
import { getCroppedImg, compressImage } from "@/utils/imageProcessor";
import { formatBytes } from "@/utils/files";
import { Button } from "@/components/ui/Button";
import { Advanced, Help, NumberSlider, Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import type { ImageEditorPreset } from "@/lib/presets";

/* ------------------------------------------------------------------ */
/* Settings model (lifted to ImageEditorTool so "Adjust settings"      */
/* on the result returns here with everything kept)                    */
/* ------------------------------------------------------------------ */

export type EditorMode = "compress" | "resize" | "crop";
export type FitMode = "crop" | "fit" | "stretch";
export type OutputFormat = "image/jpeg" | "image/png" | "image/webp";

export interface EditorSettings {
  mode: EditorMode;
  /** Size limit in KB. Always used in "compress" mode; elsewhere only when limitSize is on. */
  targetKB: number;
  limitSize: boolean;
  /** Starting quality, 10–100. */
  quality: number;
  format: OutputFormat;
  /** Exact output size; 0 means "keep the current size". */
  width: number;
  height: number;
  lockAspect: boolean;
  fit: FitMode;
  ratioKey: string;
  /** Used when ratioKey is "custom" (from a preset). */
  customAspect?: number;
  crop: { x: number; y: number };
  zoom: number;
  croppedAreaPixels: Area | null;
}

export interface ImageSource {
  url: string;
  width: number;
  height: number;
}

export const RATIOS: { key: string; label: string; value?: number }[] = [
  { key: "original", label: "Original" },
  { key: "1:1", label: "Square 1:1", value: 1 },
  { key: "4:5", label: "Portrait 4:5", value: 4 / 5 },
  { key: "3:4", label: "Portrait 3:4", value: 3 / 4 },
  { key: "9:16", label: "Story 9:16", value: 9 / 16 },
  { key: "16:9", label: "Wide 16:9", value: 16 / 9 },
  { key: "4:3", label: "Photo 4:3", value: 4 / 3 },
  { key: "3:2", label: "Photo 3:2", value: 3 / 2 },
  { key: "1.91:1", label: "Link preview 1.91:1", value: 1200 / 630 },
];

const SIZE_PRESETS = [
  { label: "Passport", w: 600, h: 600 },
  { label: "Instagram", w: 1080, h: 1080 },
  { label: "Full HD", w: 1920, h: 1080 },
];

const TARGET_PRESETS = [50, 100, 200, 500, 1024];

/** Initial settings for a newly chosen image. A preset only sets starting values. */
export function initialSettings(preset: ImageEditorPreset | undefined, file: File, source: ImageSource): EditorSettings {
  const p = preset ?? {};
  const mode: EditorMode =
    p.mode ?? (p.targetKB ? "compress" : p.width || p.height ? "resize" : p.aspect ? "crop" : "compress");

  let format: OutputFormat = "image/jpeg";
  if (p.format) format = p.format;
  else if (file.type === "image/webp") format = "image/webp";
  else if (file.type === "image/png" && mode !== "compress") format = "image/png";

  const srcAspect = source.width / source.height;
  let width = p.width ?? 0;
  let height = p.height ?? 0;
  if (width && !height) height = Math.round(width / srcAspect);
  if (height && !width) width = Math.round(height * srcAspect);

  let ratioKey = "original";
  let customAspect: number | undefined;
  if (p.aspect) {
    const match = RATIOS.find((r) => r.value && Math.abs(r.value - p.aspect!) < 0.01);
    if (match) ratioKey = match.key;
    else {
      ratioKey = "custom";
      customAspect = p.aspect;
    }
  }

  return {
    mode,
    targetKB: p.targetKB ?? 200,
    limitSize: !!p.targetKB,
    quality: 80,
    format,
    width,
    height,
    lockAspect: !(p.width && p.height),
    fit: "crop",
    ratioKey,
    customAspect,
    crop: { x: 0, y: 0 },
    zoom: 1,
    croppedAreaPixels: null,
  };
}

/* ------------------------------------------------------------------ */
/* Derived state                                                       */
/* ------------------------------------------------------------------ */

const near = (a: number, b: number) => Math.abs(a - b) < 0.005 * Math.max(a, b, 1);

export function deriveEditor(s: EditorSettings, src: ImageSource) {
  const originalAspect = src.width / src.height;
  const ratio = RATIOS.find((r) => r.key === s.ratioKey);
  const chosenAspect = s.ratioKey === "custom" && s.customAspect ? s.customAspect : ratio?.value ?? originalAspect;

  const wantsResize = s.width > 0 && s.height > 0;
  const resizeAspect = wantsResize ? s.width / s.height : chosenAspect;
  // "Crop to shape" with an exact size: the crop frame takes the size's shape.
  const shapeFromResize = wantsResize && s.fit === "crop" && !near(resizeAspect, chosenAspect);
  const cropAspect = shapeFromResize ? resizeAspect : chosenAspect;
  const cropActive = !near(cropAspect, originalAspect) || s.zoom > 1.01;

  const area = cropActive && s.croppedAreaPixels ? s.croppedAreaPixels : null;
  const baseW = area ? Math.round(area.width) : cropActive ? Math.round(Math.min(src.width, src.height * cropAspect)) : src.width;
  const baseH = area ? Math.round(area.height) : cropActive ? Math.round(Math.min(src.height, src.width / cropAspect)) : src.height;

  const resizeActive = wantsResize && (s.width !== baseW || s.height !== baseH);
  const ratioMismatch = wantsResize && !near(s.width / s.height, baseW / baseH) && !shapeFromResize;
  const useLimit = s.mode === "compress" || s.limitSize;

  return {
    originalAspect,
    chosenAspect,
    cropAspect,
    cropActive,
    shapeFromResize,
    baseW,
    baseH,
    resizeActive,
    ratioMismatch,
    useLimit,
    outW: resizeActive ? s.width : baseW,
    outH: resizeActive ? s.height : baseH,
  };
}

export function formatName(type: string) {
  return type === "image/png" ? "PNG" : type === "image/webp" ? "WebP" : "JPG";
}

/* ------------------------------------------------------------------ */
/* Processing pipeline (composes the existing imageProcessor helpers)  */
/* ------------------------------------------------------------------ */

async function fileUrl<T>(file: File, fn: (url: string) => Promise<T>): Promise<T> {
  const url = URL.createObjectURL(file);
  try {
    return await fn(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function centeredCrop(w: number, h: number, aspect: number): Area {
  const cw = Math.min(w, h * aspect);
  const ch = Math.min(h, w / aspect);
  return { x: (w - cw) / 2, y: (h - ch) / 2, width: cw, height: ch };
}

export async function renderImage(file: File, src: ImageSource, s: EditorSettings): Promise<File> {
  const d = deriveEditor(s, src);
  const fmt = s.format;
  const fail = () => {
    throw new Error("This browser couldn’t draw the image.");
  };
  let working: File = file;

  if (d.cropActive) {
    const area = s.croppedAreaPixels ?? centeredCrop(src.width, src.height, d.cropAspect);
    const scaleNow = d.resizeActive && (!d.ratioMismatch || s.fit === "stretch");
    working =
      (await getCroppedImg(src.url, area, fmt, "cut", undefined, scaleNow ? s.width : undefined, scaleNow ? s.height : undefined)) ??
      fail();
    if (scaleNow) return finish(working);
  }

  if (d.resizeActive) {
    if (d.ratioMismatch && s.fit === "fit") {
      // Pad to the target shape (white for JPG, transparent otherwise), then scale.
      const padded =
        (await fileUrl(working, (u) => getCroppedImg(u, null, fmt === "image/jpeg" ? "image/jpeg" : "image/png", "fill", s.width / s.height))) ??
        fail();
      const dims = await fileUrl(padded, (u) => measure(u));
      working =
        (await fileUrl(padded, (u) =>
          getCroppedImg(u, { x: 0, y: 0, width: dims.w, height: dims.h }, fmt, "cut", undefined, s.width, s.height),
        )) ?? fail();
    } else if (d.ratioMismatch && s.fit === "crop") {
      const dims = await fileUrl(working, (u) => measure(u));
      const area = centeredCrop(dims.w, dims.h, s.width / s.height);
      working = (await fileUrl(working, (u) => getCroppedImg(u, area, fmt, "cut", undefined, s.width, s.height))) ?? fail();
    } else {
      const dims = await fileUrl(working, (u) => measure(u));
      working =
        (await fileUrl(working, (u) =>
          getCroppedImg(u, { x: 0, y: 0, width: dims.w, height: dims.h }, fmt, "cut", undefined, s.width, s.height),
        )) ?? fail();
    }
  }

  return finish(working);

  async function finish(f: File) {
    // No limit: a generous ceiling so only the quality setting applies.
    const maxMB = d.useLimit ? s.targetKB / 1024 : 100;
    return compressImage(f, s.quality, fmt, maxMB);
  }
}

function measure(url: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = () => reject(new Error("Couldn’t read the image size."));
    img.src = url;
  });
}

/* ------------------------------------------------------------------ */
/* Adjust step UI                                                      */
/* ------------------------------------------------------------------ */

interface ImageEditorProps {
  file: File;
  source: ImageSource;
  settings: EditorSettings;
  onChange: (patch: Partial<EditorSettings>) => void;
  onProcess: (processed: File) => void;
  onStartOver: () => void;
}

const formatTarget = (kb: number) => (kb >= 1024 && kb % 1024 === 0 ? `${kb / 1024} MB` : `${kb} KB`);

export default function ImageEditor({ file, source, settings: s, onChange, onProcess, onStartOver }: ImageEditorProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const d = useMemo(() => deriveEditor(s, source), [s, source]);
  const widthId = useId();
  const heightId = useId();
  const sizeHelpId = useId();

  const onCropComplete = useCallback(
    (_area: Area, pixels: Area) => onChange({ croppedAreaPixels: pixels }),
    [onChange],
  );

  const handleProcess = async () => {
    setIsProcessing(true);
    setError(null);
    try {
      const out = await renderImage(file, source, s);
      onProcess(out);
    } catch (err) {
      console.error(err);
      const msg =
        "We couldn’t finish this image. Try a smaller size or a different format; very large photos can run out of memory on some phones.";
      setError(msg);
      toast(msg, "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const setWidth = (w: number) => {
    if (s.lockAspect && w > 0) onChange({ width: w, height: Math.max(1, Math.round(w / (d.baseW / d.baseH))) });
    else onChange({ width: w });
  };
  const setHeight = (h: number) => {
    if (s.lockAspect && h > 0) onChange({ height: h, width: Math.max(1, Math.round(h * (d.baseW / d.baseH))) });
    else onChange({ height: h });
  };

  const showCropper = s.mode === "crop" || d.cropActive;
  const actionLabel = s.mode === "compress" ? "Compress image" : s.mode === "resize" ? "Resize image" : "Crop image";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
      {/* The image is the subject: first on phones, the wide column on desktop. */}
      <div className="lg:col-span-7">
        <div className="relative h-[55svh] min-h-64 overflow-hidden rounded-md border border-rule bg-paper lg:h-[560px]">
          {showCropper ? (
            <Cropper
              image={source.url}
              crop={s.crop}
              zoom={s.zoom}
              aspect={d.cropAspect}
              onCropChange={(crop) => onChange({ crop })}
              onZoomChange={(zoom) => onChange({ zoom })}
              onCropComplete={onCropComplete}
              objectFit="contain"
              style={{
                containerStyle: { background: "transparent" },
                cropAreaStyle: { border: "2px solid #fffdf8", boxShadow: "0 0 0 9999em rgb(29 28 26 / 0.55)" },
              }}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={source.url} alt={`Preview of ${file.name}`} className="absolute inset-0 size-full object-contain" />
          )}
        </div>
        <div className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <p className="min-w-0 font-type text-sm font-bold text-ink [overflow-wrap:anywhere]">
            {file.name}
          </p>
          <p className="font-type text-sm text-ink-3 tabular">
            {formatBytes(file.size)} · {source.width} × {source.height} px
          </p>
        </div>
        {showCropper && (
          <p className="mt-1 text-sm text-ink-3">
            Drag the image to choose what stays inside the frame. Pinch or use Zoom to get closer.
          </p>
        )}
      </div>

      {/* Controls */}
      <div className="flex flex-col gap-6 lg:col-span-5">
        <Segmented<EditorMode>
          label="What do you need?"
          value={s.mode}
          onChange={(mode) => onChange({ mode })}
          columns={3}
          options={[
            { value: "compress", label: "Make it smaller", description: "Fit a file size limit" },
            { value: "resize", label: "Resize", description: "Exact width and height" },
            { value: "crop", label: "Crop", description: "Cut to a shape" },
          ]}
        />

        {s.mode === "compress" && (
          <div className="space-y-3">
            <NumberSlider
              label="Keep the file under"
              value={s.targetKB}
              onChange={(targetKB) => onChange({ targetKB })}
              min={10}
              max={10240}
              step={1}
              unit="KB"
              presets={TARGET_PRESETS}
              formatPreset={formatTarget}
              help={
                <>
                  Pick the limit from your form or upload page. We save at your starting quality ({s.quality}%) and, if
                  the file is still too big, lower the quality in small steps (up to 10 tries) until it fits. The width
                  and height stay the same.
                </>
              }
            />
            {s.format === "image/png" && (
              <InlineAlert tone="info">
                PNG keeps every detail, so it shrinks least: to fit a limit it reduces the number of colours. For the
                smallest file, choose JPG or WebP under Format and quality.
              </InlineAlert>
            )}
          </div>
        )}

        {s.mode === "resize" && (
          <div className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-bold text-ink">Common sizes</p>
              <div className="flex flex-wrap gap-2" role="group" aria-label="Common sizes">
                {SIZE_PRESETS.map((p) => {
                  const active = s.width === p.w && s.height === p.h;
                  return (
                    <button
                      key={p.label}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChange({ width: p.w, height: p.h, lockAspect: false })}
                      className={cn(
                        "target rounded-md border px-3 text-sm font-semibold transition-colors",
                        active ? "border-ink bg-ink text-white" : "border-rule-strong bg-card text-ink-2 hover:border-ink",
                      )}
                    >
                      {p.label} <span className="font-type tabular">{p.w}×{p.h}</span>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    onChange({ width: Math.round(d.baseW / 2), height: Math.round(d.baseH / 2), lockAspect: true })
                  }
                  className="target rounded-md border border-rule-strong bg-card px-3 text-sm font-semibold text-ink-2 transition-colors hover:border-ink"
                >
                  Half size
                </button>
              </div>
            </div>

            <fieldset aria-describedby={sizeHelpId}>
              <legend className="mb-2 text-sm font-bold text-ink">Exact size in pixels</legend>
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor={widthId} className="mb-1 block text-sm text-ink-2">
                    Width
                  </label>
                  <input
                    id={widthId}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={20000}
                    placeholder={String(d.baseW)}
                    value={s.width || ""}
                    onChange={(e) => setWidth(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    className="target h-11 w-full rounded-md border border-rule-strong bg-white px-3 font-type font-bold text-ink tabular placeholder:font-normal placeholder:text-ink-3 focus:border-ink focus:outline-none focus:ring-2 focus:ring-pdf/30"
                  />
                </div>
                <button
                  type="button"
                  aria-pressed={s.lockAspect}
                  onClick={() => onChange({ lockAspect: !s.lockAspect })}
                  className={cn(
                    "target grid size-11 shrink-0 place-items-center rounded-md border transition-colors",
                    s.lockAspect ? "border-ink bg-ink text-white" : "border-rule-strong bg-card text-ink-2 hover:border-ink",
                  )}
                  aria-label={s.lockAspect ? "Proportions locked" : "Lock proportions"}
                  title={s.lockAspect ? "Proportions locked" : "Lock proportions"}
                >
                  {s.lockAspect ? <Lock aria-hidden className="size-4" /> : <LockOpen aria-hidden className="size-4" />}
                </button>
                <div className="min-w-0 flex-1">
                  <label htmlFor={heightId} className="mb-1 block text-sm text-ink-2">
                    Height
                  </label>
                  <input
                    id={heightId}
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={20000}
                    placeholder={String(d.baseH)}
                    value={s.height || ""}
                    onChange={(e) => setHeight(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                    className="target h-11 w-full rounded-md border border-rule-strong bg-white px-3 font-type font-bold text-ink tabular placeholder:font-normal placeholder:text-ink-3 focus:border-ink focus:outline-none focus:ring-2 focus:ring-pdf/30"
                  />
                </div>
              </div>
              <Help id={sizeHelpId}>
                {s.lockAspect
                  ? "Proportions are locked: change one side and the other follows."
                  : "Proportions are free: set both sides."}{" "}
                Leave empty to keep the current size ({d.baseW} × {d.baseH} px).
              </Help>
              {(s.width > 0 || s.height > 0) && (
                <Button
                  variant="quiet"
                  size="sm"
                  className="mt-2"
                  onClick={() => onChange({ width: 0, height: 0, lockAspect: true })}
                >
                  <X aria-hidden className="size-4" />
                  Keep original size
                </Button>
              )}
            </fieldset>

            {s.width > 0 && s.height > 0 && (d.ratioMismatch || d.shapeFromResize) && (
              <Segmented<FitMode>
                label="The shape is different from your image. How should it fit?"
                value={s.fit}
                onChange={(fit) => onChange({ fit })}
                columns={3}
                options={[
                  { value: "crop", label: "Crop to shape", description: "Trims edges; you choose what stays" },
                  {
                    value: "fit",
                    label: "Fit inside (adds borders)",
                    description: "Whole image, white or clear borders",
                  },
                  { value: "stretch", label: "Stretch to fill", description: "Whole image, may look squashed" },
                ]}
              />
            )}
          </div>
        )}

        {s.mode === "crop" && (
          <div className="space-y-4">
            <fieldset disabled={d.shapeFromResize}>
              <legend className="mb-2 text-sm font-bold text-ink">Shape</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[...RATIOS, ...(s.ratioKey === "custom" && s.customAspect ? [{ key: "custom", label: "From your link" }] : [])].map(
                  (r) => {
                    const active = s.ratioKey === r.key;
                    return (
                      <button
                        key={r.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => onChange({ ratioKey: r.key, crop: { x: 0, y: 0 }, zoom: 1 })}
                        className={cn(
                          "target rounded-md border px-2 py-1.5 text-sm font-semibold leading-tight transition-colors disabled:opacity-45",
                          active ? "border-ink bg-ink text-white" : "border-rule-strong bg-card text-ink-2 hover:border-ink",
                        )}
                      >
                        {r.label}
                      </button>
                    );
                  },
                )}
              </div>
              {d.shapeFromResize && (
                <Help>
                  The shape comes from your Resize size ({s.width} × {s.height}). Change it under Resize.
                </Help>
              )}
            </fieldset>
            <NumberSlider
              label="Zoom"
              value={Math.round(s.zoom * 10) / 10}
              onChange={(zoom) => onChange({ zoom: Math.min(3, Math.max(1, zoom)) })}
              min={1}
              max={3}
              step={0.1}
              unit="×"
              help="Zoom in to crop tighter. Drag the image to move it inside the frame."
            />
          </div>
        )}

        <Advanced label={`Format and quality: ${formatName(s.format)}, ${s.quality}%`}>
          <Segmented<OutputFormat>
            label="Save as"
            value={s.format}
            onChange={(format) => onChange({ format })}
            columns={3}
            options={[
              { value: "image/jpeg", label: "JPG", description: "Best for photos, smallest" },
              { value: "image/png", label: "PNG", description: "Keeps transparency, larger" },
              { value: "image/webp", label: "WebP", description: "Small, works in modern browsers" },
            ]}
          />
          <NumberSlider
            label="Starting quality"
            value={s.quality}
            onChange={(quality) => onChange({ quality })}
            min={10}
            max={100}
            step={1}
            unit="%"
            help={
              s.format === "image/png"
                ? "PNG is lossless: here quality sets how many colours are kept. Lower means fewer colours and a smaller file."
                : d.useLimit
                  ? "Higher keeps more detail. With a size limit on, this is where we start; it is lowered only as far as needed to fit."
                  : "Higher keeps more detail; lower makes a smaller file. 80% looks the same as the original for most photos."
            }
          />
          {s.mode !== "compress" && (
            <div className="space-y-3">
              <label className="flex cursor-pointer items-center gap-3 text-sm font-bold text-ink">
                <input
                  type="checkbox"
                  checked={s.limitSize}
                  onChange={(e) => onChange({ limitSize: e.target.checked })}
                  className="size-5 accent-ink"
                />
                Also keep the file under a size limit
              </label>
              {s.limitSize && (
                <NumberSlider
                  label="Size limit"
                  value={s.targetKB}
                  onChange={(targetKB) => onChange({ targetKB })}
                  min={10}
                  max={10240}
                  unit="KB"
                  presets={TARGET_PRESETS}
                  formatPreset={formatTarget}
                />
              )}
            </div>
          )}
        </Advanced>

        {/* What you'll get, then the one action. Sticky on phones so it is always in reach. */}
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-rule bg-card px-4 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-t-0 lg:bg-transparent lg:p-0">
          <dl className="mb-4 grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
            <dt className="text-ink-3">Size</dt>
            <dd className="text-right font-type font-bold text-ink tabular">
              {d.outW} × {d.outH} px{d.cropActive ? ", cropped" : ""}
            </dd>
            <dt className="text-ink-3">File size</dt>
            <dd className="text-right font-type font-bold text-ink tabular">
              {d.useLimit ? `under ${formatTarget(s.targetKB)}` : "no limit"}
            </dd>
            <dt className="text-ink-3">Format</dt>
            <dd className="text-right font-type font-bold text-ink">{formatName(s.format)}</dd>
          </dl>
          {error && (
            <InlineAlert className="mb-3" title="Something went wrong">
              {error}
            </InlineAlert>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <Button size="lg" variant="primary" onClick={handleProcess} disabled={isProcessing} className="flex-1">
              {isProcessing && <Loader2 aria-hidden className="size-5 animate-spin" />}
              {isProcessing ? "Working on it…" : actionLabel}
            </Button>
            <ConfirmAction
              label="Start over"
              confirmLabel="Discard image"
              question="Your image and settings will be cleared."
              onConfirm={onStartOver}
            />
          </div>
          <p aria-live="polite" className="sr-only">
            {isProcessing ? "Working on your image." : ""}
          </p>
        </div>
      </div>
    </div>
  );
}
