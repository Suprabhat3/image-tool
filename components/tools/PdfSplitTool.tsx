"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Download, Loader2, Scissors } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { Advanced, Segmented, TextField } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { usePlatform } from "@/hooks/usePlatform";
import { takeHandoff } from "@/lib/handoff";
import type { PdfSplitPreset } from "@/lib/presets";
import { cn } from "@/lib/cn";
import { extractPageGroups, extractPages, inspectPdf, splitPdf, type PdfInspection, type SplitRange } from "@/utils/pdfProcessor";
import { renderPdfThumbnails } from "@/utils/pdfThumbnails";
import { downloadFile, downloadFilesAsZip } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/pdf-split";
/** Thumbnails beyond this are shown as numbered tiles to spare low-end phones. */
const MAX_THUMBS = 200;

type Mode = "each" | "pick" | "ranges";

/* ------------------------------------------------------------------ */
/* Range parsing with messages that name the real problem              */
/* ------------------------------------------------------------------ */

function parsePageRanges(input: string, pageCount: number): { ranges: SplitRange[]; error: string | null } {
  const parts = input
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  if (!parts.length) return { ranges: [], error: "Type at least one page or range, like 1-3." };

  const ranges: SplitRange[] = [];
  for (const part of parts) {
    const m = part.match(/^(\d+)(?:\s*(?:-|–|to)\s*(\d*))?$/i);
    if (!m) return { ranges: [], error: `“${part}” isn’t a page or range. Use numbers like 1-3, 5.` };
    const start = Number(m[1]);
    // "5-" means page 5 to the end.
    const end = m[2] === undefined ? start : m[2] === "" ? pageCount : Number(m[2]);
    if (start < 1 || end < 1) return { ranges: [], error: "Pages start at 1." };
    const tooHigh = Math.max(start, end);
    if (tooHigh > pageCount) {
      return {
        ranges: [],
        error: `Page ${tooHigh} doesn’t exist, this PDF has ${pageCount} ${pageCount === 1 ? "page" : "pages"}.`,
      };
    }
    if (start > end) return { ranges: [], error: `“${part}” runs backwards. Write it as ${end}-${start}.` };
    ranges.push({ start, end });
  }
  return { ranges, error: null };
}

const describeRange = (r: SplitRange) => (r.start === r.end ? `page ${r.start}` : `pages ${r.start}–${r.end}`);

/* ------------------------------------------------------------------ */
/* Page thumbnails: the first dozen fast, then the rest                */
/* ------------------------------------------------------------------ */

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
    renderPdfThumbnails(file, Math.min(pages, MAX_THUMBS), 140, {
      signal,
      early: { count: 12, onReady: (thumbs) => setState({ file, thumbs, done: false }) },
    })
      .then((thumbs) => !signal.aborted && setState({ file, thumbs, done: true }))
      .catch(() => !signal.aborted && setState({ file, thumbs: [], done: true }));
    return () => controller.abort();
  }, [file, pages]);
  return state.file === file ? state : { file, thumbs: [], done: false };
}

/* ------------------------------------------------------------------ */

export default function PdfSplitTool({ preset }: { preset?: PdfSplitPreset }) {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PdfInspection | null>(null);
  const [mode, setMode] = useState<Mode>(preset?.mode ?? "pick");
  const [rangeInput, setRangeInput] = useState(preset?.ranges ?? "");
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [anchor, setAnchor] = useState<number | null>(null);
  const [combine, setCombine] = useState(preset?.mode !== "ranges");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<File[]>([]);
  const [downloaded, setDownloaded] = useState(false);

  const pageCount = info?.pages ?? 0;
  const { thumbs, done: thumbsDone } = usePageThumbs(info && !info.problem ? file : null, pageCount);

  useUnsavedChanges((!!file && !results.length) || (results.length > 0 && !downloaded));

  const loadFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setInfo(null);
    setPicked(new Set());
    setAnchor(null);
    setResults([]);
    setError(null);
    const inspection = await inspectPdf(f);
    setInfo(inspection);
    if (inspection.problem) {
      toast(`“${f.name}” can’t be opened.`);
    }
  }, []);

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) void loadFile(handed);
  }, [loadFile]);

  const parsed = useMemo(
    () => (mode === "ranges" && pageCount ? parsePageRanges(rangeInput, pageCount) : { ranges: [], error: null }),
    [mode, rangeInput, pageCount],
  );
  const showRangeError = mode === "ranges" && rangeInput.trim() !== "" ? parsed.error : null;

  // Which output file each page lands in (ranges mode), for the live page map.
  const rangeOf = useMemo(() => {
    const map = new Map<number, number>();
    parsed.ranges.forEach((r, ri) => {
      for (let p = r.start; p <= r.end; p++) if (!map.has(p - 1)) map.set(p - 1, ri);
    });
    return map;
  }, [parsed.ranges]);

  const changeMode = (m: Mode) => {
    setMode(m);
    setCombine(m === "pick");
    setError(null);
  };

  const togglePage = (index: number, shift: boolean) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (shift && anchor !== null) {
        const [a, b] = anchor < index ? [anchor, index] : [index, anchor];
        const select = !prev.has(index);
        for (let i = a; i <= b; i++) {
          if (select) next.add(i);
          else next.delete(i);
        }
      } else if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
    setAnchor(index);
  };

  /* What the button will make, in words. */
  const plan = (() => {
    if (!pageCount) return { ok: false, text: "" };
    if (mode === "each") return { ok: true, text: `Makes ${pageCount} PDFs, one for each page.` };
    if (mode === "pick") {
      if (!picked.size) return { ok: false, text: "Pick at least one page." };
      const n = picked.size;
      return {
        ok: true,
        text: combine
          ? `Makes one PDF with the ${n} ${n === 1 ? "page" : "pages"} you picked.`
          : `Makes ${n} ${n === 1 ? "PDF" : "PDFs"}, one for each page you picked.`,
      };
    }
    if (!rangeInput.trim()) return { ok: false, text: "Type the pages you want, like 1-3, 5." };
    if (parsed.error) return { ok: false, text: "Fix the page ranges to continue." };
    const list = parsed.ranges.map(describeRange).join(", ");
    return {
      ok: true,
      text: combine
        ? `Makes one PDF with ${list}.`
        : parsed.ranges.length === 1
          ? `Makes one PDF with ${list}.`
          : `Makes ${parsed.ranges.length} PDFs: ${list}.`,
    };
  })();

  const split = async () => {
    if (!file || !plan.ok) return;
    setWorking(true);
    setError(null);
    const base = file.name.replace(/\.[^/.]+$/, "");
    try {
      let out: File[];
      if (mode === "each") {
        out = await splitPdf(file, "each");
      } else if (mode === "pick") {
        const indices = [...picked].sort((a, b) => a - b);
        out = combine
          ? [await extractPages(file, indices, `${base}_selected_pages.pdf`)]
          : await extractPageGroups(
              file,
              indices.map((i) => ({ indices: [i], filename: `${base}_page_${i + 1}.pdf` })),
            );
      } else if (combine) {
        const indices = parsed.ranges.flatMap((r) => Array.from({ length: r.end - r.start + 1 }, (_, k) => r.start - 1 + k));
        out = [await extractPages(file, indices, `${base}_extract.pdf`)];
      } else {
        out = await splitPdf(file, "ranges", parsed.ranges);
      }
      setResults(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg = "This PDF couldn’t be split. It may be damaged, or too large for this device’s memory. Close other tabs and retry, or open the PDF and save a new copy.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
    }
  };

  const reset = () => {
    setFile(null);
    setInfo(null);
    setPicked(new Set());
    setResults([]);
    setError(null);
    setDownloaded(false);
  };

  /* ---------------------------- Result ---------------------------- */
  if (file && results.length) {
    const many = results.length > 1;
    return (
      <ResultCard
        title={many ? `Split into ${results.length} PDFs` : "Your new PDF is ready"}
        summary={many ? "Download them all at once as a ZIP, or one at a time below." : undefined}
        primary={
          <Button
            size="lg"
            onClick={async () => {
              if (many) await downloadFilesAsZip(results, `${file.name.replace(/\.[^/.]+$/, "")}_split.zip`);
              else downloadFile(results[0]);
              setDownloaded(true);
            }}
          >
            <Download aria-hidden className="size-5" />
            {many ? "Download all (ZIP)" : "Download PDF"}
            <span className="font-type text-sm font-bold text-white/80 tabular">
              · {formatBytes(results.reduce((n, f) => n + f.size, 0))}
            </span>
          </Button>
        }
        secondary={
          <>
            <Button variant="secondary" onClick={() => setResults([])}>
              Change pages
            </Button>
            <ConfirmAction
              label="Split another PDF"
              confirmLabel="Clear this PDF"
              question={downloaded ? "This PDF and its pieces will be cleared." : "You haven’t downloaded the new files yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        {many ? (
          <div className="max-h-[26rem] overflow-y-auto">
            <FileLedger
              caption="Split files"
              numbered
              items={results.map((f, i) => ({
                id: `${i}-${f.name}`,
                name: f.name,
                size: f.size,
                status: (
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Download ${f.name}`}
                    onClick={() => {
                      downloadFile(f);
                    }}
                  >
                    <Download aria-hidden className="size-4" />
                    Download
                  </Button>
                ),
              }))}
            />
          </div>
        ) : (
          <PdfPreview file={results[0]} label={results[0].name} />
        )}
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="Split" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title="Drop the PDF you want to split"
          hint="You’ll see every page and choose what to keep."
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
    <Folder tab="Split" drawer="pdf">
      <div className="space-y-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <FileLedger
            className="min-w-0 flex-1"
            caption="PDF to split"
            items={[
              { id: "src", name: file.name, size: file.size, status, statusTone: info?.problem ? "error" : "neutral" },
            ]}
          />
          <ConfirmAction
            label="Choose another PDF"
            confirmLabel="Clear this PDF"
            question="Your page choices will be cleared."
            skipConfirm={picked.size === 0 && !rangeInput.trim()}
            onConfirm={reset}
          />
        </div>

        {info?.problem && (
          <InlineAlert title={`“${file.name}” can’t be split`}>
            {info.problem === "encrypted"
              ? "It’s password-protected. Open it, save a copy without a password (Print to PDF works), then choose that copy."
              : "It doesn’t open as a PDF. It may be damaged or only partly downloaded. Try downloading it again. If it’s very large, this device may not have enough memory to open it."}
          </InlineAlert>
        )}

        {info && !info.problem && (
          <>
            <Segmented<Mode>
              label="How do you want to split it?"
              value={mode}
              onChange={changeMode}
              columns={3}
              options={[
                { value: "pick", label: "Pick pages", description: "Tap the pages to keep" },
                { value: "ranges", label: "Ranges", description: "Type pages like 1-3, 8" },
                { value: "each", label: "Every page", description: "One PDF per page" },
              ]}
            />

            {mode === "ranges" && (
              <TextField
                label="Pages"
                value={rangeInput}
                onChange={(e) => setRangeInput(e.target.value)}
                placeholder={pageCount > 3 ? `1-3, ${Math.min(5, pageCount)}-${pageCount}` : "1-2"}
                inputMode="text"
                autoComplete="off"
                spellCheck={false}
                error={showRangeError}
                help={
                  combine
                    ? "Separate pages and ranges with commas. Everything goes into one PDF."
                    : `Separate with commas. Each range becomes its own PDF. “${Math.min(5, pageCount)}-” means to the end.`
                }
              />
            )}

            <PageGrid
              count={pageCount}
              thumbs={thumbs}
              thumbsDone={thumbsDone}
              mode={mode}
              picked={picked}
              rangeOf={rangeOf}
              onToggle={togglePage}
              onSelectAll={() => setPicked(new Set(Array.from({ length: pageCount }, (_, i) => i)))}
              onClear={() => setPicked(new Set())}
            />

            {mode !== "each" && (
              <Advanced label="Output options">
                <Segmented
                  label={mode === "pick" ? "Save the picked pages as" : "Save the ranges as"}
                  value={combine ? "one" : "separate"}
                  onChange={(v) => setCombine(v === "one")}
                  columns={2}
                  options={[
                    { value: "one", label: "One PDF", description: "All together, in page order" },
                    {
                      value: "separate",
                      label: "Separate PDFs",
                      description: mode === "pick" ? "One file per page" : "One file per range",
                    },
                  ]}
                />
              </Advanced>
            )}

            {error && <InlineAlert>{error}</InlineAlert>}

            <div className="flex flex-col gap-3 border-t border-rule pt-5 sm:flex-row sm:items-center">
              <Button size="lg" onClick={split} disabled={!plan.ok || working} aria-describedby="split-plan">
                {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Scissors aria-hidden className="size-5" />}
                {working ? "Splitting…" : mode === "each" ? "Split into pages" : "Split PDF"}
              </Button>
              <p id="split-plan" role="status" className="text-sm text-ink-2">
                {working ? "Making your new files on this device…" : plan.text}
              </p>
            </div>
          </>
        )}
      </div>
    </Folder>
  );
}

/* ------------------------------------------------------------------ */
/* Page grid                                                           */
/* ------------------------------------------------------------------ */

function PageGrid({
  count,
  thumbs,
  thumbsDone,
  mode,
  picked,
  rangeOf,
  onToggle,
  onSelectAll,
  onClear,
}: {
  count: number;
  thumbs: string[];
  thumbsDone: boolean;
  mode: Mode;
  picked: Set<number>;
  rangeOf: Map<number, number>;
  onToggle: (index: number, shift: boolean) => void;
  onSelectAll: () => void;
  onClear: () => void;
}) {
  const pick = mode === "pick";
  const { isTouch } = usePlatform();
  return (
    <section aria-labelledby="split-pages-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="split-pages-heading" className="text-base font-extrabold text-ink [font-stretch:110%]">
          {pick ? (
            <>
              Pages{" "}
              <span className="font-type text-sm font-bold text-ink-3 tabular">
                · {picked.size} of {count} picked
              </span>
            </>
          ) : (
            <>
              Pages <span className="font-type text-sm font-bold text-ink-3 tabular">· {count}</span>
            </>
          )}
        </h2>
        {pick && (
          <div className="flex gap-1">
            <Button variant="quiet" size="sm" onClick={onSelectAll} disabled={picked.size === count}>
              Pick all
            </Button>
            <Button variant="quiet" size="sm" onClick={onClear} disabled={picked.size === 0}>
              Clear
            </Button>
          </div>
        )}
      </div>
      {pick && (
        <p className="mb-3 text-sm text-ink-3">
          {isTouch ? "Tap pages to pick them." : "Click pages to pick them. Shift-click picks a run of pages."}
        </p>
      )}
      {!thumbsDone && (
        <p role="status" className="mb-3 flex items-center gap-2 text-sm text-ink-3">
          <Loader2 aria-hidden className="size-4 animate-spin" /> Drawing pages…
        </p>
      )}
      <ol
        aria-label={pick ? "Pages: pick the ones to keep" : "Pages"}
        className="grid max-h-[34rem] grid-cols-3 gap-3 overflow-y-auto rounded-md border border-rule bg-paper p-3 sm:grid-cols-5 lg:grid-cols-7"
      >
        {Array.from({ length: count }, (_, i) => {
          const selected = pick ? picked.has(i) : mode === "ranges" ? rangeOf.has(i) : true;
          const thumb = thumbs[i];
          const face = (
            <>
              <span className="relative grid aspect-[3/4] w-full place-items-center overflow-hidden rounded-sm border border-rule bg-white">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt="" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="font-type text-lg font-bold text-ink-3 tabular">{i + 1}</span>
                )}
                {pick && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-sm border-2",
                      selected ? "border-pdf bg-pdf text-white" : "border-rule-strong bg-white/90",
                    )}
                  >
                    {selected && <Check className="size-4" strokeWidth={3} />}
                  </span>
                )}
                {mode === "ranges" && rangeOf.has(i) && (
                  <span className="absolute bottom-1 left-1 rounded-sm bg-pdf px-1.5 py-0.5 font-type text-xs font-bold text-white tabular">
                    File {rangeOf.get(i)! + 1}
                  </span>
                )}
              </span>
              <span className={cn("font-type text-sm tabular", selected && pick ? "font-bold text-ink" : "text-ink-3")}>
                {i + 1}
              </span>
            </>
          );
          return (
            <li key={i}>
              {pick ? (
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-label={`Page ${i + 1}`}
                  onClick={(e) => onToggle(i, e.shiftKey)}
                  className={cn(
                    "flex w-full flex-col items-center gap-1 rounded-md border-2 p-1.5 transition-colors",
                    selected ? "border-pdf bg-pdf-tint" : "border-transparent hover:border-rule-strong",
                  )}
                >
                  {face}
                </button>
              ) : (
                <div
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md border-2 p-1.5",
                    mode === "ranges" && selected ? "border-pdf bg-pdf-tint" : "border-transparent",
                    mode === "ranges" && !selected && "opacity-60",
                  )}
                >
                  {face}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {count > MAX_THUMBS && thumbsDone && (
        <p className="mt-2 text-sm text-ink-3">
          Pages after {MAX_THUMBS} show as numbers to keep this device responsive. They work the same.
        </p>
      )}
    </section>
  );
}
