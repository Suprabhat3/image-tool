"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Download, Layers, Loader2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger, { type LedgerItem } from "@/components/ui/FileLedger";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import { inspectPdf, mergePdfs } from "@/utils/pdfProcessor";
import { renderPdfThumbnails } from "@/utils/pdfThumbnails";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/pdf-merge";
/** Every file is in memory at once while merging, so warn on the total, not per file. */
const LARGE_TOTAL_BYTES = 80 * 1024 * 1024;

interface Entry {
  id: string;
  file: File;
  /** null while the file is still being checked. */
  pages: number | null;
  problem?: "encrypted" | "unreadable";
  thumb?: string;
}

let seq = 0;
const makeEntry = (file: File): Entry => ({ id: `m${++seq}`, file, pages: null });

/**
 * Merge PDFs. Merging runs only when asked ("Merge PDFs"), never on every
 * reorder, so low-end phones stay responsive with many or large files.
 * Each file is checked once when added: page count, a first-page thumbnail,
 * and a plain reason if it is locked or unreadable.
 */
export default function PdfMerger() {
  const [entries, setEntries] = useState<Entry[]>([]);
  const [merging, setMerging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{ file: File; pages: number } | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const inspected = useRef(new Set<string>());

  useUnsavedChanges((entries.length > 0 && !result) || (!!result && !downloaded));

  const addFiles = useCallback((files: File[]) => {
    if (!files.length) return;
    setEntries((prev) => [...prev, ...files.map(makeEntry)]);
    setResult(null);
    setError(null);
  }, []);

  // Start with files handed over from another page (e.g. the homepage drop area).
  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) addFiles(handed);
  }, [addFiles]);

  // Check each new file once, one at a time, so phones are not swamped.
  useEffect(() => {
    const pending = entries.filter((e) => !inspected.current.has(e.id));
    if (!pending.length) return;
    pending.forEach((e) => inspected.current.add(e.id));
    (async () => {
      for (const entry of pending) {
        const info = await inspectPdf(entry.file);
        let thumb: string | undefined;
        if (!info.problem) {
          try {
            [thumb] = await renderPdfThumbnails(entry.file, 1, 88);
          } catch {
            thumb = undefined;
          }
        }
        setEntries((prev) =>
          prev.map((e) => (e.id === entry.id ? { ...e, pages: info.pages, problem: info.problem, thumb } : e)),
        );
      }
    })();
  }, [entries]);

  const broken = entries.filter((e) => e.problem);
  const checking = entries.some((e) => e.pages === null);
  const totalPages = entries.reduce((n, e) => n + (e.pages ?? 0), 0);
  const totalBytes = entries.reduce((n, e) => n + e.file.size, 0);
  const canMerge = entries.length >= 2 && !broken.length && !checking && !merging;

  const reorder = (from: number, to: number) => {
    setEntries((prev) => {
      const copy = [...prev];
      const [moved] = copy.splice(from, 1);
      copy.splice(to, 0, moved);
      return copy;
    });
  };

  const remove = (index: number) => {
    setEntries((prev) => prev.filter((_, i) => i !== index));
    setError(null);
  };

  const merge = async () => {
    if (!canMerge) return;
    setMerging(true);
    setError(null);
    try {
      const merged = await mergePdfs(entries.map((e) => e.file));
      setResult({ file: merged, pages: totalPages });
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg = "These PDFs couldn’t be merged. One may be damaged, or together they may be too large for this device’s memory. Close other tabs, or try merging fewer files at a time.";
      setError(msg);
      toast(msg);
    } finally {
      setMerging(false);
    }
  };

  const startOver = () => {
    setEntries([]);
    setResult(null);
    setError(null);
    setDownloaded(false);
  };

  if (result) {
    return (
      <ResultCard
        title="Your merged PDF is ready"
        summary={`${entries.length} files combined into one PDF of ${result.pages} page${result.pages === 1 ? "" : "s"}.`}
        primary={
          <Button
            size="lg"
            onClick={() => {
              downloadFile(result.file);
              setDownloaded(true);
            }}
          >
            <Download aria-hidden className="size-5" />
            Download merged PDF
            <span className="font-type text-sm font-bold text-white/80 tabular">
              · {result.pages} {result.pages === 1 ? "page" : "pages"} · {formatBytes(result.file.size)}
            </span>
          </Button>
        }
        secondary={
          <>
            <Button variant="secondary" onClick={() => setResult(null)}>
              Change order or files
            </Button>
            <ConfirmAction
              label="Start over"
              confirmLabel={`Clear ${entries.length} files`}
              question={downloaded ? "Your files will be cleared from this page." : "You haven’t downloaded the merged PDF yet."}
              onConfirm={startOver}
            />
          </>
        }
      >
        <PdfPreview file={result.file} label="Merged PDF" maxPages={48} />
      </ResultCard>
    );
  }

  if (!entries.length) {
    return (
      <Folder tab="Merge" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          multiple
          onFiles={addFiles}
          title="Drop the PDFs you want to merge"
          hint="Add two or more. You can put them in order next."
          buttonLabel="Choose PDFs"
          largeFileMB={Infinity}
        />
      </Folder>
    );
  }

  const items: LedgerItem[] = entries.map((e) => ({
    id: e.id,
    name: e.file.name,
    size: e.file.size,
    thumb: e.thumb,
    status:
      e.pages === null
        ? "Checking…"
        : e.problem === "encrypted"
          ? "Locked"
          : e.problem
            ? "Can’t open"
            : `${e.pages} ${e.pages === 1 ? "page" : "pages"}`,
    statusTone: e.problem ? "error" : "neutral",
  }));

  const disabledReason = merging
    ? null
    : entries.length < 2
      ? "Add 1 more PDF to merge"
      : broken.length
        ? `Remove ${broken.length === 1 ? "the file" : `${broken.length} files`} that can’t be opened to merge`
        : checking
          ? "Checking files…"
          : null;

  return (
    <Folder
      tab="Merge"
      drawer="pdf"
      tabAside={
        <span className="font-type font-bold tabular">
          {entries.length} {entries.length === 1 ? "file" : "files"}
          {!checking && ` · ${totalPages} pages`}
        </span>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
        <div className="min-w-0 space-y-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-lg font-extrabold text-ink [font-stretch:110%]">Merge order</h2>
            <p className="text-sm text-ink-3">Top file comes first.</p>
          </div>
          <FileLedger items={items} numbered onReorder={reorder} onRemove={remove} caption="PDFs to merge, in order" />

          {broken.map((e) => (
            <InlineAlert key={e.id} title={`“${e.file.name}” can’t be merged`}>
              {e.problem === "encrypted"
                ? "It’s password-protected. Open it, save a copy without a password (Print to PDF works), then add that copy."
                : "It doesn’t open as a PDF. It may be damaged or only partly downloaded. Try downloading it again. If it’s very large, this device may not have enough memory to open it."}
            </InlineAlert>
          ))}

          <FileDrop accept={["pdf"]} multiple compact onFiles={addFiles} title="Add more PDFs" buttonLabel="Add PDFs" largeFileMB={Infinity} />
        </div>

        <div className="flex flex-col gap-3 lg:border-l lg:border-rule lg:pl-8">
          {totalBytes > LARGE_TOTAL_BYTES && (
            <InlineAlert tone="info" title={`These files total ${formatBytes(totalBytes)}`}>
              Merging this much can be slow, or fail if this device runs low on memory.
            </InlineAlert>
          )}
          {error && <InlineAlert>{error}</InlineAlert>}
          <Button size="lg" onClick={merge} disabled={!canMerge} aria-describedby="merge-status" className="w-full">
            {merging ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Layers aria-hidden className="size-5" />}
            {merging ? "Merging…" : "Merge PDFs"}
          </Button>
          <p id="merge-status" role="status" className="text-sm text-ink-3">
            {merging
              ? `Combining ${entries.length} files on this device…`
              : (disabledReason ?? `Makes one PDF of ${totalPages} pages, in the order shown.`)}
          </p>
          <div className="mt-auto pt-2">
            <ConfirmAction
              label="Start over"
              confirmLabel={`Clear ${entries.length} ${entries.length === 1 ? "file" : "files"}`}
              question="All files will be removed from this page."
              onConfirm={startOver}
              size="sm"
            />
          </div>
        </div>
      </div>
    </Folder>
  );
}
