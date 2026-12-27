"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Loader2, Scissors } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import PdfProblem from "@/components/ui/PdfProblem";
import { PageGrid, usePagePicker, usePageThumbs } from "@/components/tools/PageGrid";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { Advanced, Segmented, TextField } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import type { PdfSplitPreset } from "@/lib/presets";
import { extractPageGroups, extractPages, inspectPdf, splitPdf, type PdfInspection, type SplitRange } from "@/utils/pdfProcessor";
import { downloadFile, downloadFilesAsZip } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/pdf-split";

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

export default function PdfSplitTool({ preset }: { preset?: PdfSplitPreset }) {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PdfInspection | null>(null);
  const [mode, setMode] = useState<Mode>(preset?.mode ?? "pick");
  const [rangeInput, setRangeInput] = useState(preset?.ranges ?? "");
  const { picked, setPicked, togglePage } = usePagePicker();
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
    setResults([]);
    setError(null);
    const inspection = await inspectPdf(f);
    setInfo(inspection);
    if (inspection.problem === "unreadable") {
      toast(`“${f.name}” can’t be opened.`);
    }
  }, [setPicked]);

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
          <PdfProblem file={file} problem={info.problem} cant="can’t be split" from={HREF} />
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
