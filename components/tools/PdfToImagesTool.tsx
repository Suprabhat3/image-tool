"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, FileImage, Loader2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import PdfProblem from "@/components/ui/PdfProblem";
import ResultCard from "@/components/ui/ResultCard";
import { PageGrid, usePagePicker, usePageThumbs } from "@/components/tools/PageGrid";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { Advanced, NumberSlider, Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import type { PdfToImagesPreset } from "@/lib/presets";
import { inspectLock } from "@/utils/pdfPassword";
import { pdfToImages, type PageImages, type PageImageType } from "@/utils/pdfToImages";
import { downloadFile, downloadFilesAsZip } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/pdf-to-jpg";

type Dpi = "96" | "150" | "300";

interface Inspection {
  pages: number;
  problem?: "encrypted" | "unreadable";
}

const pageList = (pages: number[]) => {
  const shown = pages.slice(0, 5).map((p) => p + 1);
  const more = pages.length - shown.length;
  return `${pages.length === 1 ? "Page" : "Pages"} ${shown.join(", ")}${more ? ` and ${more} more` : ""}`;
};

export default function PdfToImagesTool({ preset }: { preset?: PdfToImagesPreset }) {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<Inspection | null>(null);
  const [type, setType] = useState<PageImageType>(preset?.type ?? "image/jpeg");
  const [dpi, setDpi] = useState<Dpi>(preset?.dpi ?? "150");
  const [quality, setQuality] = useState(90);
  const [which, setWhich] = useState<"each" | "pick">("each");
  const { picked, setPicked, togglePage } = usePagePicker();
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PageImages | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const job = useRef<AbortController | null>(null);

  const pageCount = info?.pages ?? 0;
  const working = progress !== null;
  const { thumbs, done: thumbsDone } = usePageThumbs(info && !info.problem ? file : null, pageCount);
  const single = useObjectUrl(result?.files.length === 1 ? result.files[0] : null);

  useUnsavedChanges(!!file && !downloaded);
  useEffect(() => () => job.current?.abort(), []);

  const reset = useCallback(() => {
    job.current?.abort();
    setFile(null);
    setInfo(null);
    setPicked(new Set());
    setWhich("each");
    setError(null);
    setResult(null);
    setDownloaded(false);
  }, [setPicked]);

  const loadFile = useCallback(
    async (files: File[]) => {
      if (!files[0]) return;
      reset();
      setFile(files[0]);
      const { pages, state } = await inspectLock(files[0]);
      const problem =
        state === "password" || state === "unsupported" ? "encrypted" : state === "unreadable" ? "unreadable" : undefined;
      setInfo({ pages, problem });
    },
    [reset],
  );

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) void loadFile(handed);
  }, [loadFile]);

  const kind = type === "image/png" ? "PNG" : "JPG";
  const chosen = which === "each" ? Array.from({ length: pageCount }, (_, i) => i) : [...picked].sort((a, b) => a - b);
  const count = chosen.length;

  const convert = async () => {
    if (!file || !count) return;
    const controller = new AbortController();
    job.current = controller;
    setProgress({ done: 0, total: count });
    setError(null);
    try {
      const images = await pdfToImages(file, {
        pages: chosen,
        dpi: Number(dpi),
        type,
        quality: quality / 100,
        signal: controller.signal,
        onProgress: (done, total) => setProgress({ done, total }),
      });
      setResult(images);
      setDownloaded(false);
    } catch (err) {
      if (!controller.signal.aborted) {
        console.error(err);
        const msg =
          "These pages couldn’t be converted. This device may be low on memory. Choose fewer pages or a smaller size, then retry.";
        setError(msg);
        toast(msg);
      }
    } finally {
      setProgress(null);
    }
  };

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    const { files, reduced } = result;
    const many = files.length > 1;
    return (
      <ResultCard
        title={many ? `${files.length} ${kind} images are ready` : `Your ${kind} image is ready`}
        summary={many ? "Download them all at once as a ZIP, or one at a time below." : undefined}
        primary={
          <Button
            size="lg"
            onClick={async () => {
              if (many) await downloadFilesAsZip(files, `${file.name.replace(/\.[^/.]+$/, "")}_images.zip`);
              else downloadFile(files[0]);
              setDownloaded(true);
            }}
          >
            <Download aria-hidden className="size-5" />
            {many ? "Download all (ZIP)" : `Download ${kind}`}
            <span className="font-type text-sm font-bold text-white/80 tabular">
              · {formatBytes(files.reduce((n, f) => n + f.size, 0))}
            </span>
          </Button>
        }
        secondary={
          <>
            <Button variant="secondary" onClick={() => setResult(null)}>
              Change settings
            </Button>
            <ConfirmAction
              label="Convert another PDF"
              confirmLabel="Clear this PDF"
              question={downloaded ? "This PDF and its images will be cleared." : "You haven’t downloaded the images yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        <div className="space-y-4">
          {reduced.length > 0 && (
            <InlineAlert tone="info" title="Some pages were saved a little smaller">
              {pageList(reduced)} would be too large for phones to handle at this size, so{" "}
              {reduced.length === 1 ? "it has" : "they have"} fewer pixels.
            </InlineAlert>
          )}
          {many ? (
            <div className="max-h-[26rem] overflow-y-auto">
              <FileLedger
                caption="Page images"
                items={files.map((f, i) => ({
                  id: `${i}-${f.name}`,
                  name: f.name,
                  size: f.size,
                  thumb: thumbs[chosen[i]],
                  status: (
                    <Button variant="secondary" size="sm" aria-label={`Download ${f.name}`} onClick={() => downloadFile(f)}>
                      <Download aria-hidden className="size-4" />
                      Download
                    </Button>
                  ),
                }))}
              />
            </div>
          ) : (
            single && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={single}
                alt={files[0].name}
                className="mx-auto max-h-[32rem] max-w-full rounded-sm border border-rule bg-white shadow-sm"
              />
            )
          )}
        </div>
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="PDF to images" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title={`Drop the PDF you want as ${kind} images`}
          hint="Every page becomes a picture. You can also choose just some of them."
          buttonLabel="Choose a PDF"
          largeFileMB={80}
        />
      </Folder>
    );
  }

  /* ---------------------------- Working --------------------------- */
  const status = !info
    ? "Checking…"
    : info.problem === "encrypted"
      ? "Locked"
      : info.problem
        ? "Can’t open"
        : `${info.pages} ${info.pages === 1 ? "page" : "pages"}`;

  return (
    <Folder tab="PDF to images" drawer="pdf">
      <div className="space-y-6">
        <FileLedger
          caption="PDF to convert"
          items={[{ id: "src", name: file.name, size: file.size, status, statusTone: info?.problem ? "error" : "neutral" }]}
          onRemove={working ? undefined : reset}
        />

        {info?.problem && <PdfProblem file={file} problem={info.problem} cant="can’t be converted" from={HREF} />}

        {info && !info.problem && (
          <>
            <fieldset disabled={working} className="space-y-6 disabled:opacity-60">
              <legend className="sr-only">Image settings</legend>
              <div className="grid gap-6 lg:grid-cols-2">
                <Segmented<PageImageType>
                  label="Format"
                  value={type}
                  onChange={setType}
                  columns={2}
                  options={[
                    { value: "image/jpeg", label: "JPG", description: "Smaller files, works everywhere" },
                    { value: "image/png", label: "PNG", description: "Sharpest text and drawings" },
                  ]}
                />
                <Segmented<Dpi>
                  label="Size"
                  value={dpi}
                  onChange={setDpi}
                  columns={3}
                  options={[
                    { value: "96", label: "Small", description: "96 DPI, for email" },
                    { value: "150", label: "Standard", description: "150 DPI, for screens" },
                    { value: "300", label: "Large", description: "300 DPI, for printing" },
                  ]}
                />
              </div>

              {type === "image/jpeg" && (
                <Advanced label="JPG quality">
                  <NumberSlider
                    label="Quality"
                    value={quality}
                    onChange={(v) => setQuality(Math.min(100, Math.max(1, Math.round(v))))}
                    min={40}
                    max={100}
                    unit="%"
                    help="Lower makes smaller files, with slight smudging around letters."
                  />
                </Advanced>
              )}

              {pageCount > 1 && (
                <Segmented
                  label="Pages"
                  value={which}
                  onChange={setWhich}
                  columns={2}
                  options={[
                    { value: "each", label: "All pages", description: "One image per page" },
                    { value: "pick", label: "Pick pages", description: "Only the ones you choose" },
                  ]}
                />
              )}

              <PageGrid
                count={pageCount}
                thumbs={thumbs}
                thumbsDone={thumbsDone}
                mode={which}
                picked={picked}
                onToggle={togglePage}
                onSelectAll={() => setPicked(new Set(Array.from({ length: pageCount }, (_, i) => i)))}
                onClear={() => setPicked(new Set())}
              />
            </fieldset>

            {error && <InlineAlert>{error}</InlineAlert>}

            <div className="flex flex-col gap-3 border-t border-rule pt-5 sm:flex-row sm:items-center">
              <Button size="lg" onClick={convert} disabled={!count || working} aria-describedby="images-plan">
                {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <FileImage aria-hidden className="size-5" />}
                {working ? "Converting…" : `Convert to ${kind}`}
              </Button>
              {working && (
                <Button variant="secondary" onClick={() => job.current?.abort()}>
                  Cancel
                </Button>
              )}
              <div id="images-plan" role="status" className="min-w-0 flex-1 space-y-2 text-sm text-ink-2">
                {progress ? (
                  <>
                    <progress value={progress.done} max={progress.total} aria-label="Conversion progress" />
                    <p>
                      Drawing image {Math.min(progress.done + 1, progress.total)} of {progress.total} on this device…
                    </p>
                  </>
                ) : (
                  <p>{count ? `Makes ${count} ${kind} ${count === 1 ? "image" : "images"}.` : "Pick at least one page."}</p>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </Folder>
  );
}
