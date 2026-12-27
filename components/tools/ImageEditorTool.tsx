"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import { Folder } from "@/components/ui/Folder";
import { InlineAlert } from "@/components/ui/Feedback";
import ImageEditor, {
  deriveEditor,
  initialSettings,
  type EditorSettings,
  type ImageSource,
} from "@/components/ImageEditor";
import BeforeAfterPreview from "@/components/BeforeAfterPreview";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import { cn } from "@/lib/cn";
import { toast } from "@/components/Toaster";
import { formatBytes } from "@/utils/files";
import { outputName } from "@/utils/fileNames";
import type { ImageEditorPreset } from "@/lib/presets";

type Step = "choose" | "adjust" | "done";

const STEPS: { key: Step; label: string }[] = [
  { key: "choose", label: "Choose" },
  { key: "adjust", label: "Adjust" },
  { key: "done", label: "Download" },
];

function StepIndicator({ step }: { step: Step }) {
  const current = STEPS.findIndex((s) => s.key === step);
  return (
    <ol aria-label="Steps" className="mb-5 flex flex-wrap items-center gap-x-2.5 gap-y-2 text-[0.8125rem] sm:gap-x-3 sm:text-sm">
      {STEPS.map((s, i) => {
        const done = i < current;
        const now = i === current;
        return (
          <li key={s.key} aria-current={now ? "step" : undefined} className="flex items-center gap-1 sm:gap-3">
            {i > 0 && <span aria-hidden className={cn("hidden h-px w-8 sm:block", done || now ? "bg-ink" : "bg-rule")} />}
            <span
              className={cn(
                "grid size-5 shrink-0 sm:size-6 place-items-center rounded-full border font-type text-xs font-bold tabular",
                now && "border-ink bg-ink text-white",
                done && "border-image bg-image text-white",
                !now && !done && "border-rule-strong text-ink-3",
              )}
            >
              {done ? <Check aria-hidden className="size-3.5" /> : i + 1}
              {done && <span className="sr-only">Done:</span>}
            </span>
            <span className={cn("font-semibold", now ? "text-ink" : "text-ink-3")}>{s.label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function presetHint(preset?: ImageEditorPreset): string | undefined {
  if (!preset) return undefined;
  const parts: string[] = [];
  if (preset.targetKB) parts.push(`under ${preset.targetKB >= 1024 ? `${preset.targetKB / 1024} MB` : `${preset.targetKB} KB`}`);
  if (preset.width && preset.height) parts.push(`${preset.width} × ${preset.height} px`);
  else if (preset.width) parts.push(`${preset.width} px wide`);
  else if (preset.height) parts.push(`${preset.height} px tall`);
  if (!parts.length) return undefined;
  return `Set to ${parts.join(", ")}. You can change this on the next step.`;
}

function editedName(original: File, processed: File, s: EditorSettings, src: ImageSource) {
  const ext = processed.type === "image/png" ? "png" : processed.type === "image/webp" ? "webp" : "jpg";
  const d = deriveEditor(s, src);
  const tag = d.resizeActive ? `${s.width}x${s.height}` : d.cropActive ? "cropped" : "compressed";
  return outputName(original.name, tag, ext);
}

export default function ImageEditorTool({ preset }: { preset?: ImageEditorPreset } = {}) {
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState<ImageSource | null>(null);
  const [settings, setSettings] = useState<EditorSettings | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [step, setStep] = useState<Step>("choose");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useUnsavedChanges(!!file);

  const loadFile = useCallback(
    (f: File) => {
      setLoading(true);
      setLoadError(null);
      const url = URL.createObjectURL(f);
      const img = new Image();
      img.onload = () => {
        const src = { url, width: img.naturalWidth, height: img.naturalHeight };
        setFile(f);
        setSource(src);
        setSettings(initialSettings(preset, f, src));
        setResult(null);
        setStep("adjust");
        setLoading(false);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        const msg = `We couldn’t open “${f.name}”. It may be damaged or in a format this browser can’t show. Try a JPG or PNG.`;
        setLoadError(msg);
        toast(msg, "error");
        setLoading(false);
      };
      img.src = url;
    },
    [preset],
  );

  // Files handed over from another page (e.g. the homepage drop area).
  useEffect(() => {
    const waiting = takeHandoff("/image-editor");
    if (waiting[0]) loadFile(waiting[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Release the preview URL when leaving the page.
  useEffect(() => () => {
    if (source) URL.revokeObjectURL(source.url);
  }, [source]);

  const patch = useCallback((p: Partial<EditorSettings>) => setSettings((prev) => (prev ? { ...prev, ...p } : prev)), []);

  const startOver = () => {
    setFile(null);
    setSettings(null);
    setResult(null);
    setSource(null);
    setStep("choose");
  };

  const missedTarget =
    result && settings && source && deriveEditor(settings, source).useLimit && result.size > settings.targetKB * 1024;

  return (
    <Folder tab="Image editor" drawer="image">
      <StepIndicator step={step} />

      {step === "choose" && (
        <div className="space-y-3">
          {loading ? (
            <div role="status" className="flex h-56 items-center justify-center gap-2 text-ink-2">
              <Loader2 aria-hidden className="size-5 animate-spin" /> Opening your image…
            </div>
          ) : (
            <FileDrop
              accept={["image"]}
              onFiles={(files) => files[0] && loadFile(files[0])}
              hint={presetHint(preset) ?? "JPG, PNG, WebP, GIF or iPhone HEIC photos"}
              buttonLabel="Choose an image"
              allowPaste
            />
          )}
          {loadError && <InlineAlert title="That image didn’t open">{loadError}</InlineAlert>}
        </div>
      )}

      {step === "adjust" && file && source && settings && (
        <ImageEditor
          file={file}
          source={source}
          settings={settings}
          onChange={patch}
          onProcess={(out) => {
            setResult(out);
            setStep("done");
          }}
          onStartOver={startOver}
        />
      )}

      {step === "done" && file && result && settings && source && (
        <BeforeAfterPreview
          bare
          original={file}
          processed={result}
          downloadName={editedName(file, result, settings, source)}
          onAdjust={() => setStep("adjust")}
          onStartOver={startOver}
          note={
            missedTarget ? (
              <InlineAlert
                tone="info"
                title={`Still over ${formatBytes(settings.targetKB * 1024)}`}
              >
                Quality is already as low as it goes at this pixel size. Use Adjust settings to make the image
                smaller (try Half size), or save as JPG or WebP.
              </InlineAlert>
            ) : undefined
          }
        />
      )}
    </Folder>
  );
}
