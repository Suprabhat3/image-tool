"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Check,
  Download,
  FileText,
  ImagePlus,
  Loader2,
  Pencil,
  RotateCw,
  SwitchCamera,
  Trash2,
} from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import { Folder } from "@/components/ui/Folder";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import ResultCard from "@/components/ui/ResultCard";
import PdfPreview from "@/components/ui/PdfPreview";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { toast } from "@/components/Toaster";
import { formatBytes } from "@/utils/files";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { usePaperSize } from "@/hooks/usePaperSize";
import { takeHandoff } from "@/lib/handoff";
import { createImagesPdf, prepareImagesForPDF, type ImageForPDF } from "@/utils/pdfProcessor";
import { canvasToBlob, decodeImage } from "@/utils/imagesToPdf";

type ScanPage = ImageForPDF & { id: string };
type CameraProblem = { title: string; body: string } | null;

let nextId = 1;

/** Rotates a page 90° clockwise (the full photo, on this device, via canvas). */
async function rotatePage(page: ScanPage): Promise<ScanPage> {
  const decoded = await decodeImage(page.file);
  let blob: Blob;
  try {
    const canvas = document.createElement("canvas");
    canvas.width = decoded.height;
    canvas.height = decoded.width;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("rotate");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(canvas.width / 2, canvas.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(decoded.image, -decoded.width / 2, -decoded.height / 2);
    blob = await canvasToBlob(canvas, "image/jpeg", 0.92);
    canvas.width = canvas.height = 0;
  } finally {
    decoded.release();
  }
  const file = new File([blob], page.file.name.replace(/\.[^/.]+$/, "") + ".jpg", { type: "image/jpeg" });
  const [prepared] = await prepareImagesForPDF([file]);
  return { ...prepared, id: page.id };
}

function describeCameraError(err: unknown): CameraProblem {
  const name = (err as { name?: string })?.name;
  if (name === "NotAllowedError" || name === "SecurityError") {
    return {
      title: "Camera access is blocked",
      body: "To allow it, tap the lock or camera icon next to the web address, set Camera to Allow, then press Try again. On iPhone you can also go to Settings › Safari › Camera.",
    };
  }
  if (name === "NotFoundError" || name === "OverconstrainedError") {
    return { title: "No camera found", body: "This device doesn’t seem to have a camera we can use." };
  }
  if (name === "NotReadableError") {
    return {
      title: "The camera is busy",
      body: "Another app or tab may be using it. Close it and press Try again.",
    };
  }
  return {
    title: "The camera didn’t open",
    body: "This browser can’t open the camera here. Upload photos of your pages instead.",
  };
}

export default function ScanToPdfTool() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const shutterRef = useRef<HTMLButtonElement>(null);
  const openButtonRef = useRef<HTMLButtonElement>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [captures, setCaptures] = useState<ScanPage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isStartingCamera, setIsStartingCamera] = useState(false);
  const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
  const [pageSize, setPageSize] = usePaperSize<"a4" | "letter">();
  const [importProgress, setImportProgress] = useState<{ done: number; total: number } | null>(null);
  const [cameraProblem, setCameraProblem] = useState<CameraProblem>(null);
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState("");
  const [result, setResult] = useState<File | null>(null);
  const captureCounter = useRef(0);

  useUnsavedChanges(captures.length > 0);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOpen(false);
  }, []);

  useEffect(() => () => streamRef.current?.getTracks().forEach((t) => t.stop()), []);

  // Bind the stream once the full-screen video is mounted; lock page scroll meanwhile.
  useEffect(() => {
    if (!cameraOpen || !streamRef.current) return;
    const video = videoRef.current;
    if (!video) return;
    video.srcObject = streamRef.current;
    video.muted = true;
    video.playsInline = true;
    video.play().catch(() => {
      video.onloadedmetadata = () => video.play().catch(() => {});
    });
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    shutterRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && stopCamera();
    window.addEventListener("keydown", onKey);
    return () => {
      video.srcObject = null;
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [cameraOpen, facingMode, stopCamera]);

  // Return focus to the camera button after closing.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (wasOpen.current && !cameraOpen) openButtonRef.current?.focus();
    wasOpen.current = cameraOpen;
  }, [cameraOpen]);

  const resultUrl = useObjectUrl(result);

  const startCamera = async (facing: "environment" | "user" = facingMode) => {
    setIsStartingCamera(true);
    setCameraProblem(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("unsupported");
      streamRef.current?.getTracks().forEach((t) => t.stop());
      let media: MediaStream;
      try {
        media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
      } catch (first) {
        if ((first as { name?: string })?.name === "NotAllowedError") throw first;
        media = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false,
        });
      }
      streamRef.current = media;
      setFacingMode(facing);
      setCameraOpen(true);
    } catch (err) {
      const problem = describeCameraError(err);
      setCameraProblem(problem);
      setCameraOpen(false);
      toast(`${problem?.title}. You can upload photos instead.`, "error");
    } finally {
      setIsStartingCamera(false);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas || video.videoWidth === 0) return;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      async (blob) => {
        if (!blob) return;
        captureCounter.current += 1;
        const file = new File([blob], `scan_${captureCounter.current}.jpg`, { type: "image/jpeg" });
        try {
          const [prepared] = await prepareImagesForPDF([file]);
          setCaptures((prev) => {
            setAnnounce(`Page ${prev.length + 1} captured.`);
            return [...prev, { ...prepared, id: `s${nextId++}` }];
          });
        } catch {
          toast("That photo didn’t save. Please take it again.", "error");
        }
      },
      "image/jpeg",
      0.92,
    );
  };

  const importFiles = async (files: File[]) => {
    if (!files.length) return;
    setError(null);
    setImportProgress({ done: 0, total: files.length });
    let failed = 0;
    for (let i = 0; i < files.length; i++) {
      try {
        const [prepared] = await prepareImagesForPDF([files[i]]);
        setCaptures((prev) => [...prev, { ...prepared, id: `s${nextId++}` }]);
      } catch {
        failed++;
      }
      setImportProgress({ done: i + 1, total: files.length });
    }
    setImportProgress(null);
    if (failed) {
      const msg = `${failed} photo${failed === 1 ? "" : "s"} couldn’t be read and ${failed === 1 ? "was" : "were"} skipped. Try exporting ${failed === 1 ? "it" : "them"} as JPG.`;
      setError(msg);
      toast(msg, "error");
    }
  };

  useEffect(() => {
    const waiting = takeHandoff("/scan-to-pdf");
    if (waiting.length) importFiles(waiting);
  }, []);

  const movePage = (from: number, to: number) => {
    if (to < 0 || to >= captures.length) return;
    setCaptures((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
    setAnnounce(`Page moved to position ${to + 1} of ${captures.length}.`);
  };

  const removePage = (index: number) => {
    const removed = captures[index];
    setCaptures((prev) => prev.filter((_, i) => i !== index));
    setAnnounce(`Page ${index + 1} removed.`);
    toast(`Page ${index + 1} removed.`, "info", {
      label: "Undo",
      onClick: () =>
        setCaptures((prev) => {
          if (prev.some((p) => p.id === removed.id)) return prev;
          const copy = [...prev];
          copy.splice(Math.min(index, copy.length), 0, removed);
          return copy;
        }),
    });
  };

  const rotateAt = async (index: number) => {
    const page = captures[index];
    try {
      const rotated = await rotatePage(page);
      setCaptures((prev) => prev.map((p) => (p.id === page.id ? rotated : p)));
      setAnnounce(`Page ${index + 1} rotated.`);
    } catch {
      toast("That page couldn’t be rotated.", "error");
    }
  };

  const buildPdf = async () => {
    if (!captures.length) return;
    setIsProcessing(true);
    setError(null);
    try {
      // Scans read best edge to edge on portrait paper, at a size that's easy to email.
      const pdf = await createImagesPdf(captures, { pageSize, orientation: "portrait", margin: 0, quality: "balanced" }, "scan.pdf");
      setResult(pdf);
    } catch {
      const msg = "We couldn’t create the PDF. Try removing a few pages and create it again.";
      setError(msg);
      toast(msg, "error");
    } finally {
      setIsProcessing(false);
    }
  };

  const startOver = () => {
    setCaptures([]);
    setResult(null);
    setError(null);
  };

  const count = captures.length;
  const pagesLabel = `${count} page${count === 1 ? "" : "s"}`;

  /* ---------------- Full-screen camera ---------------- */
  const cameraView = cameraOpen && (
    <div role="dialog" aria-modal="true" aria-label="Camera" className="fixed inset-0 z-[100] flex flex-col bg-black">
      <video ref={videoRef} autoPlay playsInline muted className="absolute inset-0 size-full object-cover" />

      <div className="relative z-10 flex items-center justify-between gap-2 bg-black/60 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-3">
        <button
          type="button"
          onClick={stopCamera}
          className="flex h-12 items-center gap-2 rounded-md px-3 font-semibold text-white hover:bg-white/10"
        >
          <ArrowLeft aria-hidden className="size-5" />
          Back
        </button>
        <span className="rounded-md bg-black/70 px-3 py-1.5 font-type text-base font-bold text-white tabular" aria-hidden>
          {pagesLabel}
        </span>
        <button
          type="button"
          onClick={() => startCamera(facingMode === "environment" ? "user" : "environment")}
          className="grid size-12 place-items-center rounded-md text-white hover:bg-white/10"
          aria-label="Switch camera"
        >
          <SwitchCamera aria-hidden className="size-6" />
        </button>
      </div>

      {count > 0 && (
        <ol aria-label="Captured pages" className="relative z-10 mt-auto flex gap-2 overflow-x-auto px-4 pb-2">
          {captures.map((c, i) => (
            <li key={c.id} className="relative h-20 w-14 shrink-0 overflow-hidden rounded-sm border-2 border-white bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {c.dataUrl && <img src={c.dataUrl} alt={`Page ${i + 1}`} className="size-full object-cover" />}
            </li>
          ))}
        </ol>
      )}

      <div
        className={`relative z-10 grid grid-cols-3 items-center bg-black/60 px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] ${count ? "" : "mt-auto"}`}
      >
        <span aria-hidden />
        <button
          ref={shutterRef}
          type="button"
          onClick={capturePhoto}
          className="mx-auto grid size-20 place-items-center rounded-full border-4 border-white/60 bg-white transition-transform active:scale-95"
          aria-label={`Take photo of page ${count + 1}`}
        >
          <span className="size-16 rounded-full border-2 border-ink/20 bg-white" />
        </button>
        <button
          type="button"
          onClick={stopCamera}
          className="ml-auto flex h-12 items-center gap-2 rounded-md bg-white px-4 font-bold text-ink"
        >
          <Check aria-hidden className="size-5" />
          Done
        </button>
      </div>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );

  /* ---------------- Result ---------------- */
  if (result) {
    return (
      <Folder tab="Scan to PDF" drawer="pdf">
        <ResultCard
          bare
          title="Your scan is ready"
          summary={`${pagesLabel} on ${pageSize === "a4" ? "A4" : "Letter"} paper.`}
          primary={
            resultUrl ? (
              <ButtonLink href={resultUrl} download={result.name} size="lg">
                <Download aria-hidden className="size-5" />
                Download PDF · {formatBytes(result.size)}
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
                <Pencil aria-hidden className="size-4" />
                Change pages
              </Button>
              <ConfirmAction
                label="Start over"
                confirmLabel="Discard scan"
                question="All pages will be cleared."
                onConfirm={startOver}
              />
            </>
          }
        >
          <PdfPreview file={result} label="Check the pages" />
        </ResultCard>
      </Folder>
    );
  }

  /* ---------------- Capture + pages ---------------- */
  return (
    <>
      {cameraView}
      <canvas ref={canvasRef} className="hidden" />

      <Folder
        tab="Scan to PDF"
        drawer="pdf"
        tabAside={count ? <span className="font-type font-bold tabular">{pagesLabel}</span> : undefined}
      >
        <div className="space-y-6">
          <div className="space-y-3">
            <Button
              ref={openButtonRef}
              size="lg"
              onClick={() => startCamera()}
              disabled={isStartingCamera}
              className="w-full sm:w-auto"
            >
              {isStartingCamera ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Camera aria-hidden className="size-5" />}
              {isStartingCamera ? "Opening camera…" : count ? "Scan more pages" : "Open camera"}
            </Button>
            <p className="text-sm text-ink-3">
              Lay each page flat in good light and fill the screen with it. Photos stay on this device.
            </p>
          </div>

          {cameraProblem && (
            <InlineAlert
              title={cameraProblem.title}
              action={
                cameraProblem.title !== "No camera found" ? (
                  <Button variant="secondary" size="sm" onClick={() => startCamera()}>
                    Try again
                  </Button>
                ) : undefined
              }
            >
              {cameraProblem.body} You can also upload photos instead, just below.
            </InlineAlert>
          )}

          {importProgress ? (
            <div role="status" className="space-y-2">
              <progress value={importProgress.done} max={importProgress.total} aria-label="Adding photos" />
              <p className="text-sm text-ink-2">
                Adding <span className="font-type font-bold tabular">{importProgress.done}</span> of{" "}
                <span className="font-type font-bold tabular">{importProgress.total}</span>…
              </p>
            </div>
          ) : (
            <FileDrop
              accept={["image"]}
              multiple
              compact
              onFiles={importFiles}
              title={cameraProblem ? "Upload photos instead" : "Or upload photos"}
              hint="Photos of your pages, in any order; you can rearrange them"
              buttonLabel="Upload photos"
            />
          )}

          {error && <InlineAlert title="Some photos were skipped">{error}</InlineAlert>}

          {count > 0 && (
            <section aria-labelledby="scan-pages-heading" className="space-y-3">
              <h2 id="scan-pages-heading" className="flex items-center gap-2 text-base font-bold text-ink">
                <FileText aria-hidden className="size-5 text-ink-2" /> Pages, in order
              </h2>
              <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                {captures.map((c, i) => (
                  <li key={c.id} className="flex flex-col rounded-md border border-rule bg-paper p-2">
                    <div className="relative aspect-[3/4] overflow-hidden rounded-sm border border-rule bg-white">
                      {c.dataUrl && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={c.dataUrl} alt={`Page ${i + 1}`} className="size-full object-contain" />
                      )}
                      <span className="absolute bottom-1 left-1 rounded-sm bg-ink px-1.5 py-0.5 font-type text-sm font-bold text-white tabular">
                        {i + 1}
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => movePage(i, i - 1)}
                        disabled={i === 0}
                        aria-label={`Move page ${i + 1} earlier`}
                        className="target grid place-items-center rounded-md border border-rule-strong bg-card text-ink-2 hover:border-ink disabled:opacity-30"
                      >
                        <ArrowLeft aria-hidden className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => movePage(i, i + 1)}
                        disabled={i === count - 1}
                        aria-label={`Move page ${i + 1} later`}
                        className="target grid place-items-center rounded-md border border-rule-strong bg-card text-ink-2 hover:border-ink disabled:opacity-30"
                      >
                        <ArrowRight aria-hidden className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => rotateAt(i)}
                        aria-label={`Rotate page ${i + 1} clockwise`}
                        className="target grid place-items-center rounded-md border border-rule-strong bg-card text-ink-2 hover:border-ink"
                      >
                        <RotateCw aria-hidden className="size-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removePage(i)}
                        aria-label={`Remove page ${i + 1}`}
                        className="target grid place-items-center rounded-md border border-stamp/40 bg-card text-stamp hover:bg-stamp hover:text-white focus-visible:bg-stamp focus-visible:text-white"
                      >
                        <Trash2 aria-hidden className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
              <p aria-live="polite" className="sr-only">
                {cameraOpen ? "" : announce}
              </p>
            </section>
          )}

          {count > 0 && (
            <>
              <Segmented<"a4" | "letter">
                label="Paper size"
                value={pageSize}
                onChange={setPageSize}
                columns={2}
                options={[
                  { value: "a4", label: "A4", description: "Most countries" },
                  { value: "letter", label: "Letter", description: "US and Canada" },
                ]}
              />
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button size="lg" onClick={buildPdf} disabled={isProcessing || !!importProgress}>
                  {isProcessing ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <FileText aria-hidden className="size-5" />}
                  {isProcessing ? "Creating PDF…" : `Create PDF (${pagesLabel})`}
                </Button>
                <div className="sm:ml-auto">
                  <ConfirmAction
                    label="Clear all"
                    confirmLabel={`Discard ${pagesLabel}`}
                    question="All pages will be cleared."
                    onConfirm={startOver}
                  />
                </div>
              </div>
            </>
          )}

          {count === 0 && !importProgress && (
            <p className="flex items-center gap-2 text-sm text-ink-3">
              <ImagePlus aria-hidden className="size-4" /> Your pages will appear here, ready to reorder, rotate or remove.
            </p>
          )}
        </div>
      </Folder>
    </>
  );
}
