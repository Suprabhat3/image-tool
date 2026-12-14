"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, Loader2, Minimize2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { ActionPanel, Workspace } from "@/components/ui/Workspace";
import PdfPreview from "@/components/ui/PdfPreview";
import { Advanced, Help, NumberSlider, Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import type { PdfCompressPreset } from "@/lib/presets";
import { compressPdf, countCompressibleImages, inspectPdf, type PdfInspection } from "@/utils/pdfProcessor";
import { downloadFile } from "@/utils/download";
import { formatBytes, percentSaved } from "@/utils/files";

const HREF = "/pdf-compress";

type Level = "smallest" | "balanced" | "best";
const LEVELS: Record<Level, number> = { smallest: 30, balanced: 60, best: 80 };

const levelFor = (q: number): Level | "custom" =>
  (Object.keys(LEVELS) as Level[]).find((k) => LEVELS[k] === q) ?? "custom";

/** "under 1 MB", "below 500 KB", "1.5mb" → bytes, or null if there's no size in it. */
function parseTargetBytes(label?: string): number | null {
  const m = label?.match(/(\d+(?:\.\d+)?)\s*(kb|mb)/i);
  if (!m) return null;
  return Number(m[1]) * (m[2].toLowerCase() === "mb" ? 1024 * 1024 : 1024);
}

interface Scan {
  info: PdfInspection;
  /** JPEG photos/scans that can be shrunk, out of all images. null if the scan failed. */
  images: { jpeg: number; images: number } | null;
}

export default function PdfCompressor({ preset }: { preset?: PdfCompressPreset }) {
  const initialQuality = Math.min(90, Math.max(10, preset?.quality ?? LEVELS.balanced));
  const [file, setFile] = useState<File | null>(null);
  const [scan, setScan] = useState<Scan | null>(null);
  const [quality, setQuality] = useState(initialQuality);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  const notSmallerRef = useRef<HTMLDivElement>(null);
  // Land keyboard and screen reader users on the "didn't get smaller" news.
  useEffect(() => {
    notSmallerRef.current?.focus();
  }, [result]);

  const targetBytes = parseTargetBytes(preset?.targetLabel);
  const level = levelFor(quality);

  useUnsavedChanges((!!file && !result) || (!!result && !downloaded && result.size < (file?.size ?? 0)));

  const loadFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setScan(null);
    setResult(null);
    setError(null);
    const info = await inspectPdf(f);
    if (info.problem) {
      setScan({ info, images: null });
      toast(`“${f.name}” can’t be opened.`);
      return;
    }
    let images: Scan["images"] = null;
    try {
      images = await countCompressibleImages(f);
    } catch {
      images = null;
    }
    setScan({ info, images });
  }, []);

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) void loadFile(handed);
  }, [loadFile]);

  const compress = async (q = quality) => {
    if (!file) return;
    setWorking(true);
    setError(null);
    setProgress(null);
    try {
      const out = await compressPdf(file, q, (done, total) => setProgress({ done, total }));
      setResult(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg = "This PDF couldn’t be compressed. It may be damaged. Try opening and saving it again, then retry.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
      setProgress(null);
    }
  };

  const reset = () => {
    setFile(null);
    setScan(null);
    setResult(null);
    setError(null);
    setDownloaded(false);
  };

  const nothingToShrink = scan?.images && scan.images.jpeg === 0;

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    const saved = percentSaved(file.size, result.size);
    const smaller = result.size < file.size && saved >= 1;

    if (!smaller) {
      return (
        <Folder tab="Compress" drawer="pdf">
          <div ref={notSmallerRef} tabIndex={-1} className="space-y-5 outline-none">
            <InlineAlert tone="info" title="This PDF didn’t get any smaller">
              <p>
                Your original is <span className="font-type font-bold tabular">{formatBytes(file.size)}</span>; the
                compressed copy came out at <span className="font-type font-bold tabular">{formatBytes(result.size)}</span>.
                This tool shrinks the photos and scanned pages inside a PDF. Text, fonts and drawings are kept as they are, so
                a PDF that is mostly text, or whose images are already compressed, has little to gain.
              </p>
            </InlineAlert>
            <div>
              <h2 className="text-base font-extrabold text-ink [font-stretch:110%]">What you can try</h2>
              <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-2">
                {quality > LEVELS.smallest && <li>Compress again with “Smallest file”, which lowers photo quality further.</li>}
                <li>If the PDF came from a scanner or phone, scan again at a lower resolution (150 dpi is plenty for reading).</li>
                <li>If it was made in Word or similar, export it again with a “smaller file” or “minimum size” option.</li>
                <li>Split off only the pages you need with the Split PDF tool.</li>
              </ul>
            </div>
            <div className="flex flex-col gap-3 border-t border-rule pt-5 sm:flex-row sm:flex-wrap sm:items-center">
              {quality > LEVELS.smallest ? (
                <Button
                  size="lg"
                  onClick={() => {
                    setQuality(LEVELS.smallest);
                    setResult(null);
                    void compress(LEVELS.smallest);
                  }}
                >
                  <Minimize2 aria-hidden className="size-5" /> Try “Smallest file”
                </Button>
              ) : (
                <Button size="lg" onClick={() => setResult(null)}>
                  Back to settings
                </Button>
              )}
              <Button variant="secondary" onClick={reset}>
                Choose another PDF
              </Button>
              {result.size > file.size && (
                <Button variant="quiet" onClick={() => downloadFile(result)} className="sm:ml-auto">
                  Download anyway ({formatBytes(result.size)}, larger than your original)
                </Button>
              )}
            </div>
          </div>
        </Folder>
      );
    }

    const hitTarget = targetBytes !== null ? result.size <= targetBytes : null;
    return (
      <ResultCard
        title="Your PDF is smaller"
        before={file.size}
        after={result.size}
        summary={
          <>
            {formatBytes(file.size - result.size)} lighter, {saved}% smaller.
            {hitTarget === true && ` That’s ${preset?.targetLabel}.`}
          </>
        }
        primary={
          <Button
            size="lg"
            onClick={() => {
              downloadFile(result);
              setDownloaded(true);
            }}
          >
            <Download aria-hidden className="size-5" />
            Download PDF
            <span className="font-type text-sm font-bold text-white/80 tabular">· {formatBytes(result.size)}</span>
          </Button>
        }
        secondary={
          <>
            <Button variant="secondary" onClick={() => setResult(null)}>
              Change settings
            </Button>
            <ConfirmAction
              label="Compress another"
              confirmLabel="Clear this PDF"
              question={downloaded ? "This PDF will be cleared from the page." : "You haven’t downloaded the smaller PDF yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        {hitTarget === false && (
          <InlineAlert tone="info" title={`Still not ${preset?.targetLabel}`}>
            {quality > LEVELS.smallest
              ? "Choose “Change settings” and try “Smallest file”. If it’s still too big, split the PDF and send it in parts."
              : "This is as small as this tool can make it. Split the PDF and send it in parts, or scan it again at a lower resolution."}
          </InlineAlert>
        )}
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="Compress" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title="Drop the PDF you want to make smaller"
          hint={preset?.targetLabel ? `Aiming for ${preset.targetLabel}. Works best on scans and PDFs with photos.` : "Works best on scans and PDFs with photos."}
          buttonLabel="Choose a PDF"
          largeFileMB={80}
        />
      </Folder>
    );
  }

  /* ---------------------------- Settings -------------------------- */
  const info = scan?.info;
  const status = !scan
    ? "Checking…"
    : info?.problem === "encrypted"
      ? "Locked"
      : info?.problem
        ? "Can’t open"
        : `${info!.pages} ${info!.pages === 1 ? "page" : "pages"}`;

  const ledger = (
    <FileLedger
      caption="PDF to compress"
      items={[{ id: "src", name: file.name, size: file.size, status, statusTone: info?.problem ? "error" : "neutral" }]}
      onRemove={working ? undefined : reset}
    />
  );

  if (!scan || info?.problem) {
    return (
      <Folder tab="Compress" drawer="pdf">
        <div className="space-y-6">
          {ledger}
          {info?.problem && (
            <InlineAlert title={`“${file.name}” can’t be compressed`}>
              {info.problem === "encrypted"
                ? "It’s password-protected. Open it, save a copy without a password (Print to PDF works), then choose that copy."
                : "It doesn’t open as a PDF. It may be damaged or only partly downloaded. Try downloading it again."}
            </InlineAlert>
          )}
        </div>
      </Folder>
    );
  }

  const levelLabel =
    level === "custom" ? `Custom (${quality})` : { smallest: "Smallest file", balanced: "Balanced", best: "Best quality" }[level];

  return (
    <Folder tab="Compress" drawer="pdf">
      <Workspace
        aside={
          <ActionPanel
            title="Your smaller PDF"
            summary={[
              { label: "Now", value: <span className="font-type tabular">{formatBytes(file.size)}</span> },
              ...(preset?.targetLabel ? [{ label: "Aiming for", value: preset.targetLabel }] : []),
              { label: "Level", value: levelLabel },
              ...(scan.images
                ? [{ label: "Images to shrink", value: <span className="font-type tabular">{scan.images.jpeg}</span> }]
                : []),
            ]}
            status={
              working && (
                <div role="status" className="space-y-2">
                  {progress && progress.total > 0 ? (
                    <>
                      <progress value={progress.done} max={progress.total} aria-label="Compression progress" />
                      <p className="text-sm text-ink-2">
                        Shrinking image <span className="font-type tabular">{Math.min(progress.done + 1, progress.total)}</span> of{" "}
                        <span className="font-type tabular">{progress.total}</span> on this device…
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-ink-2">Reading your PDF…</p>
                  )}
                </div>
              )
            }
          >
            <Button size="lg" onClick={() => void compress()} disabled={working}>
              {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Minimize2 aria-hidden className="size-5" />}
              {working ? "Compressing…" : "Compress PDF"}
            </Button>
          </ActionPanel>
        }
      >
        {ledger}

        <PdfPreview file={file} label="Your pages" maxPages={8} strip />

        {nothingToShrink ? (
          <InlineAlert tone="info" title="There may be little to shrink here">
            This PDF has no photos or scanned pages this tool can compress, so it will likely stay about the same size. You can
            still try.
          </InlineAlert>
        ) : (
          <Help>
            Only the photos and scanned pages inside the PDF get smaller: oversized ones are resized and re-saved. Text stays sharp and unchanged.
            {scan.images && scan.images.jpeg > 0 && (
              <>
                {" "}
                Found <span className="font-type font-bold text-ink-2 tabular">{scan.images.jpeg}</span>{" "}
                {scan.images.jpeg === 1 ? "image" : "images"} to work on.
              </>
            )}
          </Help>
        )}

        <div>
          <Segmented<Level>
            label="How small?"
            value={level === "custom" ? ("" as Level) : level}
            onChange={(v) => setQuality(LEVELS[v])}
            columns={3}
            options={[
              { value: "smallest", label: "Smallest file", description: "Photos resized for screens. For email and upload limits." },
              { value: "balanced", label: "Balanced", description: "Sharp on screen and on paper. Recommended." },
              { value: "best", label: "Best quality", description: "Print-ready photos. Saves less space." },
            ]}
          />
          {level === "custom" && (
            <Help>
              Using your own setting: photo quality <span className="font-type font-bold text-ink-2 tabular">{quality}</span>.
            </Help>
          )}
        </div>

        <Advanced label="Exact photo quality">
          <NumberSlider
            label="Photo quality"
            value={quality}
            onChange={setQuality}
            min={10}
            max={90}
            step={5}
            help="Lower numbers make smaller files with softer photos. Very large photos are also resized: up to 1400 px on the long side at 35 or below, 2000 px up to 65, and 2800 px above. Smallest file is 30, Balanced 60, Best quality 80."
          />
        </Advanced>

        {error && <InlineAlert>{error}</InlineAlert>}
      </Workspace>
    </Folder>
  );
}
