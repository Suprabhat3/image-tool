"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Download, Layers, Loader2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger, { type LedgerItem } from "@/components/ui/FileLedger";
import { Folder } from "@/components/ui/Folder";
import { Button, ButtonLink } from "@/components/ui/Button";
import { NumberSlider, Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import ResultCard from "@/components/ui/ResultCard";
import { toast } from "@/components/Toaster";
import { batchProcessImages } from "@/utils/imageProcessor";
import { downloadFilesAsZip } from "@/utils/download";
import { formatBytes, percentSaved } from "@/utils/files";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import type { BatchPreset } from "@/lib/presets";

type FormatChoice = "same" | "image/jpeg" | "image/png" | "image/webp";
type SizeChoice = "keep" | "shrink";

interface Entry {
  id: string;
  file: File;
  thumb: string;
  result?: File;
  resultUrl?: string;
  state: "ready" | "waiting" | "working" | "done" | "failed";
}

const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

let nextId = 1;

/** Give each output a name whose extension matches its real format, without duplicates. */
function nameFor(original: File, type: string, used: Set<string>) {
  const base = original.name.replace(/\.[^/.]+$/, "") || "image";
  const ext = EXT[type] ?? original.name.split(".").pop() ?? "img";
  let name = `${base}.${ext}`;
  for (let n = 2; used.has(name.toLowerCase()); n++) name = `${base} (${n}).${ext}`;
  used.add(name.toLowerCase());
  return name;
}

export default function BatchProcessorTool({ preset }: { preset?: BatchPreset } = {}) {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [quality, setQuality] = useState(preset?.quality ?? 70);
  const [format, setFormat] = useState<FormatChoice>(preset?.format ?? "same");
  const [sizeChoice, setSizeChoice] = useState<SizeChoice>(preset?.maxDimension ? "shrink" : "keep");
  const [maxDimension, setMaxDimension] = useState(preset?.maxDimension ?? 1920);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [error, setError] = useState<string | null>(null);
  const [zipping, setZipping] = useState(false);
  const [processedWith, setProcessedWith] = useState<string | null>(null);
  const entriesRef = useRef(entries);
  entriesRef.current = entries;

  useUnsavedChanges(entries.length > 0);

  const settingsKey = `${quality}|${format}|${sizeChoice}|${maxDimension}`;

  const addFiles = (files: File[]) => {
    setError(null);
    setEntries((prev) => [
      ...prev,
      ...files.map((file) => ({ id: `f${nextId++}`, file, thumb: URL.createObjectURL(file), state: "ready" as const })),
    ]);
  };

  useEffect(() => {
    const waiting = takeHandoff("/batch-process");
    if (waiting.length) addFiles(waiting);
  }, []);

  // Release every preview and result URL when the tool goes away.
  useEffect(
    () => () => {
      entriesRef.current.forEach((e) => {
        URL.revokeObjectURL(e.thumb);
        if (e.resultUrl) URL.revokeObjectURL(e.resultUrl);
      });
    },
    [],
  );

  const removeAt = (i: number) => {
    setEntries((prev) => {
      const gone = prev[i];
      if (gone) {
        URL.revokeObjectURL(gone.thumb);
        if (gone.resultUrl) URL.revokeObjectURL(gone.resultUrl);
      }
      return prev.filter((_, j) => j !== i);
    });
  };

  const clearAll = () => {
    entries.forEach((e) => {
      URL.revokeObjectURL(e.thumb);
      if (e.resultUrl) URL.revokeObjectURL(e.resultUrl);
    });
    setEntries([]);
    setProcessedWith(null);
    setError(null);
  };

  const handleProcess = async () => {
    const list = entriesRef.current;
    if (!list.length) return;
    setIsProcessing(true);
    setError(null);
    setProgress({ done: 0, total: list.length });
    setEntries((prev) =>
      prev.map((e) => {
        if (e.resultUrl) URL.revokeObjectURL(e.resultUrl);
        return { ...e, result: undefined, resultUrl: undefined, state: "waiting" };
      }),
    );

    const used = new Set<string>();
    let failed = 0;
    for (let i = 0; i < list.length; i++) {
      const entry = list[i];
      setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, state: "working" } : e)));
      try {
        const [out] = await batchProcessImages([entry.file], {
          quality,
          format: format === "same" ? undefined : format,
          maxWidthOrHeight: sizeChoice === "shrink" ? maxDimension : undefined,
        });
        const type = out.type || entry.file.type;
        const named = new File([out], nameFor(entry.file, type, used), { type });
        const url = URL.createObjectURL(named);
        setEntries((prev) =>
          prev.map((e) => (e.id === entry.id ? { ...e, result: named, resultUrl: url, state: "done" } : e)),
        );
      } catch {
        failed++;
        setEntries((prev) => prev.map((e) => (e.id === entry.id ? { ...e, state: "failed" } : e)));
      }
      setProgress({ done: i + 1, total: list.length });
    }

    if (failed) {
      const msg = `${failed} of ${list.length} images couldn’t be processed. They may be damaged or too large for this device; the others are ready.`;
      setError(msg);
      toast(msg, "error");
    }
    setProcessedWith(settingsKey);
    setIsProcessing(false);
  };

  const downloadZip = async (files: File[]) => {
    setZipping(true);
    try {
      await downloadFilesAsZip(files, "nothinguploaded-images.zip");
    } catch {
      const msg = "We couldn’t build the ZIP file. Try downloading the images one by one from the list.";
      setError(msg);
      toast(msg, "error");
    } finally {
      setZipping(false);
    }
  };

  const items: LedgerItem[] = useMemo(
    () =>
      entries.map((e) => {
        let status: React.ReactNode = "Ready";
        let tone: LedgerItem["statusTone"] = "neutral";
        if (e.state === "waiting") status = "Waiting";
        if (e.state === "working") status = "Working…";
        if (e.state === "failed") {
          status = "Failed";
          tone = "error";
        }
        if (e.state === "done" && e.result && e.resultUrl) {
          tone = "done";
          const saved = percentSaved(e.file.size, e.result.size);
          status = (
            <ButtonLink
              href={e.resultUrl}
              download={e.result.name}
              variant="quiet"
              size="sm"
              className="font-type text-image"
              aria-label={`Download ${e.result.name}, ${formatBytes(e.result.size)}`}
            >
              <Download aria-hidden className="size-4" />
              {formatBytes(e.result.size)}
              {saved > 0 && <span className="hidden text-ink-3 sm:inline">−{saved}%</span>}
            </ButtonLink>
          );
        }
        return { id: e.id, name: e.file.name, size: e.file.size, thumb: e.thumb, status, statusTone: tone };
      }),
    [entries],
  );

  const results = entries.filter((e) => e.result).map((e) => e.result!);
  const doneEntries = entries.filter((e) => e.result);
  const beforeTotal = doneEntries.reduce((a, e) => a + e.file.size, 0);
  const afterTotal = results.reduce((a, f) => a + f.size, 0);
  const stale = processedWith !== null && processedWith !== settingsKey && results.length > 0;
  const hasUnprocessed = entries.some((e) => e.state === "ready");

  return (
    <Folder
      tab="Batch images"
      drawer="image"
      tabAside={
        entries.length > 0 ? (
          <span className="font-type font-bold tabular">
            {entries.length} image{entries.length === 1 ? "" : "s"}
          </span>
        ) : undefined
      }
    >
      {entries.length === 0 ? (
        <FileDrop
          accept={["image"]}
          multiple
          onFiles={addFiles}
          hint="Add as many images as you like: JPG, PNG, WebP, GIF or HEIC"
          buttonLabel="Choose images"
          allowPaste
          largeFileMB={25}
        />
      ) : (
        <div className="space-y-6">
          <FileLedger
            items={items}
            onRemove={isProcessing ? undefined : removeAt}
            caption="Images in this batch"
          />
          {!isProcessing && (
            <FileDrop
              accept={["image"]}
              multiple
              compact
              onFiles={addFiles}
              title="Add more images"
              hint="They join the list above"
              buttonLabel="Add images"
              largeFileMB={25}
            />
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Segmented<FormatChoice>
              label="Save as"
              value={format}
              onChange={setFormat}
              columns={4}
              options={[
                { value: "same", label: "Same", description: "Keep each format" },
                { value: "image/jpeg", label: "JPG", description: "Photos, smallest" },
                { value: "image/png", label: "PNG", description: "Transparency" },
                { value: "image/webp", label: "WebP", description: "Small, modern" },
              ]}
            />
            <NumberSlider
              label="Quality"
              value={quality}
              onChange={setQuality}
              min={10}
              max={95}
              unit="%"
              presets={[50, 70, 85]}
              help="Lower makes smaller files. 70% suits most photos for web and email. PNG keeps every detail and uses this to limit colours."
            />
            <div className="space-y-4 lg:col-span-2">
              <Segmented<SizeChoice>
                label="Pixel size"
                value={sizeChoice}
                onChange={setSizeChoice}
                columns={2}
                options={[
                  { value: "keep", label: "Keep size", description: "Same width and height" },
                  { value: "shrink", label: "Shrink large images", description: "Limit the longest side" },
                ]}
              />
              {sizeChoice === "shrink" && (
                <NumberSlider
                  label="Longest side at most"
                  value={maxDimension}
                  onChange={setMaxDimension}
                  min={100}
                  max={8000}
                  step={10}
                  unit="px"
                  presets={[800, 1280, 1920, 2560]}
                  help="Wider or taller images are scaled down to this, keeping their shape. Smaller ones are left as they are."
                />
              )}
            </div>
          </div>

          {stale && !isProcessing && (
            <InlineAlert tone="info">Settings changed. Process again to update the files below.</InlineAlert>
          )}
          {error && <InlineAlert title="Some images didn’t work">{error}</InlineAlert>}

          {isProcessing && (
            <div className="space-y-2" role="status">
              <progress value={progress.done} max={progress.total} aria-label="Processing images" />
              <p className="text-sm text-ink-2">
                Processing <span className="font-type font-bold tabular">{Math.min(progress.done + 1, progress.total)}</span> of{" "}
                <span className="font-type font-bold tabular">{progress.total}</span>… keep this tab open.
              </p>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button
              size="lg"
              variant={results.length && !stale && !hasUnprocessed ? "secondary" : "primary"}
              onClick={handleProcess}
              disabled={isProcessing}
            >
              {isProcessing ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Layers aria-hidden className="size-5" />}
              {isProcessing
                ? "Processing…"
                : processedWith
                  ? "Process again"
                  : `Process ${entries.length} image${entries.length === 1 ? "" : "s"}`}
            </Button>
            {!isProcessing && (
              <div className="sm:ml-auto">
                <ConfirmAction
                  label="Clear all"
                  confirmLabel={`Remove ${entries.length} image${entries.length === 1 ? "" : "s"}`}
                  question="The list and any results will be cleared."
                  onConfirm={clearAll}
                />
              </div>
            )}
          </div>

          {!isProcessing && results.length > 0 && (
            <ResultCard
              bare
              className="border-t border-rule pt-6"
              title={`${results.length} image${results.length === 1 ? "" : "s"} ready`}
              before={beforeTotal}
              after={afterTotal}
              primary={
                <Button size="lg" onClick={() => downloadZip(results)} disabled={zipping}>
                  {zipping ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Download aria-hidden className="size-5" />}
                  Download all (ZIP) · {formatBytes(afterTotal)}
                </Button>
              }
              secondary={<p className="text-sm text-ink-3">Or download single images from the list above.</p>}
            />
          )}
        </div>
      )}
    </Folder>
  );
}
