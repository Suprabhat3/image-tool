"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Download, Loader2, Repeat } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import { Folder } from "@/components/ui/Folder";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import ResultCard from "@/components/ui/ResultCard";
import CompareSlider from "@/components/CompareSlider";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { toast } from "@/components/Toaster";
import { convertImageFormat } from "@/utils/imageProcessor";
import { formatBytes } from "@/utils/files";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import type { FormatConverterPreset } from "@/lib/presets";

type Target = "image/jpeg" | "image/png" | "image/webp";

const NAMES: Record<string, string> = {
  "image/jpeg": "JPG",
  "image/png": "PNG",
  "image/webp": "WebP",
  "image/gif": "GIF",
  "image/bmp": "BMP",
  "image/avif": "AVIF",
};

function sourceName(file: File) {
  return NAMES[file.type] ?? (file.name.split(".").pop() || "image").toUpperCase();
}

export default function FormatConverterTool({ preset }: { preset?: FormatConverterPreset } = {}) {
  const [file, setFile] = useState<File | null>(null);
  const [target, setTarget] = useState<Target>(preset?.to ?? "image/webp");
  const [isProcessing, setIsProcessing] = useState(false);
  const [result, setResult] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  useUnsavedChanges(!!file);

  const pick = (f: File) => {
    setFile(f);
    setResult(null);
    setError(null);
    // Don't offer "convert to the same format" by default.
    if (!preset?.to && f.type === target) setTarget(target === "image/jpeg" ? "image/webp" : "image/jpeg");
  };

  useEffect(() => {
    const waiting = takeHandoff("/format-converter");
    if (waiting[0]) pick(waiting[0]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const thumb = useObjectUrl(file);
  const resultUrl = useObjectUrl(result);

  const handleConvert = async () => {
    if (!file) return;
    setIsProcessing(true);
    setError(null);
    try {
      setResult(await convertImageFormat(file, target));
    } catch {
      const msg = `We couldn’t convert “${file.name}”. The file may be damaged, or this browser can’t save ${NAMES[target]}. Try another format.`;
      setError(msg);
      toast(msg, "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const startOver = () => {
    setFile(null);
    setResult(null);
    setError(null);
  };

  const fromLabel = file ? sourceName(file) : preset?.from;

  return (
    <Folder tab="Format converter" drawer="image">
      {!file && (
        <div className="space-y-3">
          <FileDrop
            accept={["image"]}
            onFiles={(files) => files[0] && pick(files[0])}
            title={preset?.from ? `Drop your ${preset.from} image here` : undefined}
            hint={
              preset?.to
                ? `It will be converted to ${NAMES[preset.to]}. You can pick another format next.`
                : "JPG, PNG, WebP, GIF or iPhone HEIC photos"
            }
            buttonLabel="Choose an image"
            allowPaste
          />
          <p className="text-sm text-ink-3">
            Converting many images? Use{" "}
            <Link href="/batch-process" className="font-semibold text-ink underline">
              Batch processing
            </Link>
            .
          </p>
        </div>
      )}

      {file && !result && (
        <div className="space-y-6">
          <div className="flex items-center gap-4 border-y border-rule py-3">
            {thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumb} alt="" className="size-14 shrink-0 rounded-sm border border-rule bg-paper object-cover" />
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate font-type text-sm font-bold text-ink" title={file.name}>
                {file.name}
              </p>
              <p className="font-type text-sm text-ink-3 tabular">
                {fromLabel} · {formatBytes(file.size)}
              </p>
            </div>
            <ConfirmAction
              label="Change image"
              confirmLabel="Change"
              question="Pick a different image?"
              onConfirm={startOver}
              skipConfirm
              size="sm"
            />
          </div>

          <div className="flex items-center gap-3 text-base font-bold text-ink" aria-hidden>
            <span className="rounded-sm border border-rule-strong px-2 py-0.5 font-type">{fromLabel}</span>
            <ArrowRight className="size-5 text-ink-3" />
            <span className="rounded-sm bg-image px-2 py-0.5 font-type text-white">{NAMES[target]}</span>
          </div>

          <Segmented<Target>
            label="Convert to"
            value={target}
            onChange={setTarget}
            columns={3}
            options={[
              { value: "image/jpeg", label: "JPG", description: "Best for photos, opens everywhere" },
              { value: "image/png", label: "PNG", description: "Keeps transparency, larger file" },
              { value: "image/webp", label: "WebP", description: "Small, works in modern browsers" },
            ]}
            help={
              target === file.type
                ? `This image is already ${NAMES[target]}. Converting will simply save a fresh copy.`
                : target === "image/jpeg" && file.type !== "image/jpeg"
                  ? "JPG has no transparency: any see-through areas become white."
                  : undefined
            }
          />

          {error && <InlineAlert title="Conversion failed">{error}</InlineAlert>}

          <Button size="lg" onClick={handleConvert} disabled={isProcessing} className="w-full sm:w-auto">
            {isProcessing ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Repeat aria-hidden className="size-5" />}
            {isProcessing ? "Converting…" : `Convert to ${NAMES[target]}`}
          </Button>
        </div>
      )}

      {file && result && (
        <ResultCard
          bare
          title={`Converted to ${NAMES[result.type] ?? NAMES[target]}`}
          before={file.size}
          after={result.size}
          summary={
            result.size > file.size
              ? `${NAMES[result.type]} files are often larger than ${fromLabel} for this kind of image. The picture itself is unchanged.`
              : undefined
          }
          primary={
            resultUrl ? (
              <ButtonLink href={resultUrl} download={result.name} size="lg">
                <Download aria-hidden className="size-5" />
                Download {NAMES[result.type] ?? "image"} · {formatBytes(result.size)}
              </ButtonLink>
            ) : (
              <Button size="lg" disabled>
                Preparing download…
              </Button>
            )
          }
          secondary={
            <>
              <Button variant="secondary" onClick={() => setResult(null)}>
                Pick another format
              </Button>
              <ConfirmAction
                label="Start over"
                confirmLabel="Discard image"
                question="Your image and result will be cleared."
                onConfirm={startOver}
              />
            </>
          }
        >
          {thumb && resultUrl && (
            <CompareSlider beforeUrl={thumb} afterUrl={resultUrl} beforeLabel="Original" afterLabel="Result" />
          )}
        </ResultCard>
      )}
    </Folder>
  );
}
