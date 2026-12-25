"use client";

import React, { useCallback, useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Download, Loader2, RotateCcw, RotateCw, Trash2, Undo2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import type { PdfRotatePreset } from "@/lib/presets";
import { cn } from "@/lib/cn";
import { arrangePdfPages, inspectPdf, type PdfInspection } from "@/utils/pdfProcessor";
import { renderPdfThumbnails } from "@/utils/pdfThumbnails";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/pdf-rotate";
const MAX_THUMBS = 200;

type Turn = 0 | 90 | 180 | 270;

interface PageItem {
  /** Original 0-based page index. */
  index: number;
  turn: Turn;
  removed: boolean;
}

const addTurn = (t: Turn, by: 90 | -90): Turn => (((t + by + 360) % 360) as Turn);

function usePageThumbs(file: File | null, pages: number) {
  const [state, setState] = useState<{ file: File | null; thumbs: string[]; done: boolean }>({
    file: null,
    thumbs: [],
    done: false,
  });
  useEffect(() => {
    if (!file || !pages) return;
    const controller = new AbortController();
    const { signal } = controller;
    renderPdfThumbnails(file, Math.min(pages, MAX_THUMBS), 160, {
      signal,
      early: { count: 12, onReady: (thumbs) => setState({ file, thumbs, done: false }) },
    })
      .then((thumbs) => !signal.aborted && setState({ file, thumbs, done: true }))
      .catch(() => !signal.aborted && setState({ file, thumbs: [], done: true }));
    return () => controller.abort();
  }, [file, pages]);
  return state.file === file ? state : { file, thumbs: [], done: false };
}

export default function PdfRotateTool({ preset }: { preset?: PdfRotatePreset }) {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PdfInspection | null>(null);
  const [pages, setPages] = useState<PageItem[]>([]);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const [announce, setAnnounce] = useState("");

  const pageCount = info?.pages ?? 0;
  const { thumbs, done: thumbsDone } = usePageThumbs(info && !info.problem ? file : null, pageCount);

  const changed = pages.some((p, i) => p.turn !== 0 || p.removed || p.index !== i);
  useUnsavedChanges((!!file && !result) || (!!result && !downloaded));

  const loadFile = useCallback(
    async (files: File[]) => {
      const f = files[0];
      if (!f) return;
      setFile(f);
      setInfo(null);
      setPages([]);
      setResult(null);
      setError(null);
      const inspection = await inspectPdf(f);
      setInfo(inspection);
      if (inspection.problem) {
        toast(`“${f.name}” can’t be opened.`);
        return;
      }
      const start = (preset?.degrees ?? 0) as Turn;
      setPages(Array.from({ length: inspection.pages }, (_, i) => ({ index: i, turn: start, removed: false })));
    },
    [preset?.degrees],
  );

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) void loadFile(handed);
  }, [loadFile]);

  const update = (pos: number, fn: (p: PageItem) => PageItem) =>
    setPages((prev) => prev.map((p, i) => (i === pos ? fn(p) : p)));

  const turnPage = (pos: number, by: 90 | -90) => {
    const next = addTurn(pages[pos].turn, by);
    update(pos, (p) => ({ ...p, turn: next }));
    setAnnounce(`Page ${pages[pos].index + 1} turned to ${next} degrees.`);
  };

  const turnAll = (by: 90 | -90) => {
    setPages((prev) => prev.map((p) => (p.removed ? p : { ...p, turn: addTurn(p.turn, by) })));
    setAnnounce(`All pages turned ${by > 0 ? "right" : "left"}.`);
  };

  const move = (pos: number, dir: -1 | 1) => {
    const to = pos + dir;
    if (to < 0 || to >= pages.length) return;
    setPages((prev) => {
      const copy = [...prev];
      [copy[pos], copy[to]] = [copy[to], copy[pos]];
      return copy;
    });
    setAnnounce(`Page ${pages[pos].index + 1} moved to position ${to + 1}.`);
  };

  const keptCount = pages.filter((p) => !p.removed).length;
  const turnedCount = pages.filter((p) => !p.removed && p.turn !== 0).length;
  const removedCount = pages.length - keptCount;
  const moved = pages.some((p, i) => p.index !== i);

  const summary = [
    turnedCount && `${turnedCount} ${turnedCount === 1 ? "page" : "pages"} turned`,
    moved && "order changed",
    removedCount && `${removedCount} removed`,
  ]
    .filter(Boolean)
    .join(", ");

  const apply = async () => {
    if (!file || !changed || !keptCount) return;
    setWorking(true);
    setError(null);
    try {
      const out = await arrangePdfPages(
        file,
        pages.filter((p) => !p.removed).map((p) => ({ index: p.index, turn: p.turn })),
      );
      setResult(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg = "The updated PDF couldn’t be made. The file may be damaged, or too large for this device’s memory. Close other tabs and retry, or open the PDF and save a new copy.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
    }
  };

  const reset = () => {
    setFile(null);
    setInfo(null);
    setPages([]);
    setResult(null);
    setError(null);
    setDownloaded(false);
  };

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    return (
      <ResultCard
        title="Your updated PDF is ready"
        summary={`${summary.charAt(0).toUpperCase()}${summary.slice(1)}. ${keptCount} ${keptCount === 1 ? "page" : "pages"} in total.`}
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
              Keep editing
            </Button>
            <ConfirmAction
              label="Start over"
              confirmLabel="Clear this PDF"
              question={downloaded ? "This PDF and your changes will be cleared." : "You haven’t downloaded the updated PDF yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        <PdfPreview file={result} label="Updated PDF" maxPages={48} />
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="Rotate" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title="Drop the PDF with pages to fix"
          hint="You’ll see every page and can turn, move or remove them."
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
    <Folder tab="Rotate" drawer="pdf">
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <FileLedger
            className="min-w-0 flex-1"
            caption="PDF to edit"
            items={[{ id: "src", name: file.name, size: file.size, status, statusTone: info?.problem ? "error" : "neutral" }]}
          />
          <ConfirmAction
            label="Choose another PDF"
            confirmLabel="Discard changes"
            question="Your page changes will be lost."
            skipConfirm={!changed}
            onConfirm={reset}
          />
        </div>

        {info?.problem && (
          <InlineAlert title={`“${file.name}” can’t be edited`}>
            {info.problem === "encrypted"
              ? "It’s password-protected. Open it, save a copy without a password (Print to PDF works), then choose that copy."
              : "It doesn’t open as a PDF. It may be damaged or only partly downloaded. Try downloading it again. If it’s very large, this device may not have enough memory to open it."}
          </InlineAlert>
        )}

        {info && !info.problem && pages.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-sm font-bold text-ink">All pages</span>
              <Button variant="secondary" size="sm" onClick={() => turnAll(-90)}>
                <RotateCcw aria-hidden className="size-4" /> Rotate all left
              </Button>
              <Button variant="secondary" size="sm" onClick={() => turnAll(90)}>
                <RotateCw aria-hidden className="size-4" /> Rotate all right
              </Button>
              {changed && (
                <Button
                  variant="quiet"
                  size="sm"
                  onClick={() => setPages(pages.map((_, i) => ({ index: i, turn: 0, removed: false })))}
                >
                  <Undo2 aria-hidden className="size-4" /> Undo all changes
                </Button>
              )}
            </div>

            {!thumbsDone && (
              <p role="status" className="flex items-center gap-2 text-sm text-ink-3">
                <Loader2 aria-hidden className="size-4 animate-spin" /> Drawing pages…
              </p>
            )}

            <ol
              aria-label="Pages, in their new order"
              className="grid max-h-[40rem] grid-cols-2 gap-3 overflow-y-auto rounded-md border border-rule bg-paper p-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5"
            >
              {pages.map((p, pos) => {
                const n = p.index + 1;
                return (
                  <li
                    key={p.index}
                    className={cn(
                      "flex flex-col gap-2 rounded-md border bg-card p-2",
                      p.removed ? "border-dashed border-rule-strong" : p.turn ? "border-pdf" : "border-rule",
                    )}
                  >
                    <div className="flex items-baseline justify-between gap-2 px-0.5">
                      <span className="font-type text-sm font-bold text-ink tabular">
                        {pos + 1}
                        {p.index !== pos && <span className="font-normal text-ink-3"> (was {n})</span>}
                      </span>
                      <span
                        className={cn(
                          "font-type text-xs font-bold tabular",
                          p.removed ? "text-stamp" : p.turn ? "text-pdf" : "text-ink-3",
                        )}
                      >
                        {p.removed ? "Removed" : `${p.turn}°`}
                      </span>
                    </div>
                    <div className="grid aspect-square place-items-center overflow-hidden rounded-sm border border-rule bg-white p-1">
                      {thumbs[p.index] ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={thumbs[p.index]}
                          alt={`Page ${n}${p.turn ? `, turned ${p.turn} degrees` : ""}`}
                          className={cn(
                            "max-h-full max-w-full object-contain shadow-sm transition-transform duration-200 ease-[var(--ease-paper)]",
                            p.removed && "opacity-30 grayscale",
                          )}
                          style={{ transform: `rotate(${p.turn}deg)` }}
                        />
                      ) : (
                        <span
                          className={cn("font-type text-2xl font-bold text-ink-3 tabular", p.removed && "opacity-40")}
                          style={{ transform: `rotate(${p.turn}deg)` }}
                        >
                          {n}
                        </span>
                      )}
                    </div>
                    {p.removed ? (
                      <Button variant="secondary" size="sm" onClick={() => update(pos, (x) => ({ ...x, removed: false }))}>
                        <Undo2 aria-hidden className="size-4" /> Put back
                        <span className="sr-only"> page {n}</span>
                      </Button>
                    ) : (
                      <>
                        <div className="grid grid-cols-2 gap-1">
                          <Button variant="secondary" size="sm" aria-label={`Rotate page ${n} left`} onClick={() => turnPage(pos, -90)}>
                            <RotateCcw aria-hidden className="size-4" />
                          </Button>
                          <Button variant="secondary" size="sm" aria-label={`Rotate page ${n} right`} onClick={() => turnPage(pos, 90)}>
                            <RotateCw aria-hidden className="size-4" />
                          </Button>
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          <Button variant="quiet" size="sm" className="px-0" aria-label={`Move page ${n} earlier`} disabled={pos === 0} onClick={() => move(pos, -1)}>
                            <ArrowLeft aria-hidden className="size-4" />
                          </Button>
                          <Button
                            variant="quiet"
                            size="sm"
                            className="px-0"
                            aria-label={`Move page ${n} later`}
                            disabled={pos === pages.length - 1}
                            onClick={() => move(pos, 1)}
                          >
                            <ArrowRight aria-hidden className="size-4" />
                          </Button>
                          <Button
                            variant="quiet"
                            size="sm"
                            className="px-0 text-ink-3 hover:bg-stamp-tint hover:text-stamp focus-visible:text-stamp"
                            aria-label={`Remove page ${n}`}
                            disabled={keptCount === 1}
                            onClick={() => {
                              update(pos, (x) => ({ ...x, removed: true }));
                              setAnnounce(`Page ${n} removed. Use Put back to restore it.`);
                            }}
                          >
                            <Trash2 aria-hidden className="size-4" />
                          </Button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ol>
            <p aria-live="polite" className="sr-only">
              {announce}
            </p>
            {pageCount > MAX_THUMBS && thumbsDone && (
              <p className="text-sm text-ink-3">
                Pages after {MAX_THUMBS} show as numbers to keep this device responsive. They work the same.
              </p>
            )}

            {error && <InlineAlert>{error}</InlineAlert>}

            <div className="flex flex-col gap-3 border-t border-rule pt-5 sm:flex-row sm:items-center">
              <Button size="lg" onClick={apply} disabled={!changed || working} aria-describedby="rotate-plan">
                {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <RotateCw aria-hidden className="size-5" />}
                {working ? "Saving…" : "Create updated PDF"}
              </Button>
              <p id="rotate-plan" role="status" className="text-sm text-ink-2">
                {working
                  ? "Building your PDF on this device…"
                  : changed
                    ? `${summary.charAt(0).toUpperCase()}${summary.slice(1)}. ${keptCount} ${keptCount === 1 ? "page" : "pages"} will be saved.`
                    : "Turn, move or remove a page first."}
              </p>
            </div>
          </>
        )}
      </div>
    </Folder>
  );
}
