"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileOutput, Loader2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { ActionPanel, Workspace } from "@/components/ui/Workspace";
import PdfPreview from "@/components/ui/PdfPreview";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import { convertPdfToWord } from "@/utils/pdfToWord";
import { inspectPdf, type PdfInspection } from "@/utils/pdfProcessor";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/pdf-to-word";

export default function PdfToWordTool() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PdfInspection | null>(null);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  useUnsavedChanges((!!file && !result) || (!!result && !downloaded));

  const loadFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setInfo(null);
    setResult(null);
    setError(null);
    const inspection = await inspectPdf(f);
    setInfo(inspection);
    if (inspection.problem) toast(`“${f.name}” can’t be opened.`);
  }, []);

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) void loadFile(handed);
  }, [loadFile]);

  const convert = async () => {
    if (!file) return;
    setWorking(true);
    setError(null);
    setProgress(null);
    try {
      const out = await convertPdfToWord(file, (done, total) => setProgress({ done, total }));
      setResult(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg = "This PDF couldn’t be converted. It may be damaged, or too large for this device’s memory. Close other tabs and retry, or open the PDF and save a new copy.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
      setProgress(null);
    }
  };

  const reset = () => {
    setFile(null);
    setInfo(null);
    setResult(null);
    setError(null);
    setDownloaded(false);
  };

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    return (
      <ResultCard
        title="Your Word file is ready"
        summary="Each PDF page’s text starts on a new page. Pages that were scans show a short note instead of text."
        primary={
          <Button
            size="lg"
            onClick={() => {
              downloadFile(result);
              setDownloaded(true);
            }}
          >
            <Download aria-hidden className="size-5" />
            Download Word file
            <span className="font-type text-sm font-bold text-white/80 tabular">· {formatBytes(result.size)}</span>
          </Button>
        }
        secondary={
          <ConfirmAction
            label="Convert another"
            confirmLabel="Clear this file"
            question={downloaded ? "This file will be cleared from the page." : "You haven’t downloaded the Word file yet."}
            onConfirm={reset}
          />
        }
      >
        <FileLedger caption="Converted file" items={[{ id: "out", name: result.name, size: result.size, status: ".docx" }]} />
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="PDF to Word" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title="Drop the PDF to turn into Word"
          hint="Works with PDFs that have real text, not scans."
          buttonLabel="Choose a PDF"
          largeFileMB={80}
        />
      </Folder>
    );
  }

  /* ---------------------------- Ready ----------------------------- */
  const status = !info
    ? "Checking…"
    : info.problem === "encrypted"
      ? "Locked"
      : info.problem
        ? "Can’t open"
        : `${info.pages} ${info.pages === 1 ? "page" : "pages"}`;

  const ledger = (
    <FileLedger
      caption="PDF to convert"
      items={[{ id: "src", name: file.name, size: file.size, status, statusTone: info?.problem ? "error" : "neutral" }]}
      onRemove={working ? undefined : reset}
    />
  );

  if (!info || info.problem) {
    return (
      <Folder tab="PDF to Word" drawer="pdf">
        <div className="space-y-6">
          {ledger}
          {info?.problem && (
            <InlineAlert title={`“${file.name}” can’t be converted`}>
              {info.problem === "encrypted"
                ? "It’s password-protected. Open it, save a copy without a password (Print to PDF works), then choose that copy."
                : "It doesn’t open as a PDF. It may be damaged or only partly downloaded. Try downloading it again. If it’s very large, this device may not have enough memory to open it."}
            </InlineAlert>
          )}
        </div>
      </Folder>
    );
  }

  return (
    <Folder tab="PDF to Word" drawer="pdf">
      <Workspace
        aside={
          <ActionPanel
            title="Your Word file"
            summary={[
              { label: "Pages", value: <span className="font-type tabular">{info.pages}</span> },
              { label: "Format", value: "Editable .docx" },
              { label: "Kept", value: "Text and paragraphs" },
            ]}
            status={
              working && (
                <div role="status" className="space-y-2">
                  {progress && progress.total > 0 ? (
                    <>
                      <progress value={progress.done} max={progress.total} aria-label="Conversion progress" />
                      <p className="text-sm text-ink-2">
                        Reading page <span className="font-type tabular">{Math.min(progress.done + 1, progress.total)}</span> of{" "}
                        <span className="font-type tabular">{progress.total}</span> on this device…
                      </p>
                    </>
                  ) : (
                    <p className="text-sm text-ink-2">Opening your PDF…</p>
                  )}
                </div>
              )
            }
          >
            <Button size="lg" onClick={convert} disabled={working}>
              {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <FileOutput aria-hidden className="size-5" />}
              {working ? "Converting…" : "Convert to Word"}
            </Button>
          </ActionPanel>
        }
      >
        {ledger}

        <PdfPreview file={file} label="Your pages" maxPages={8} strip />

        <InlineAlert tone="info" title="What you’ll get">
          An editable Word file with the text of every page. Layout, images, tables and fonts are not carried over, so expect
          to tidy the formatting. Scanned pages are pictures of text and come out empty.
        </InlineAlert>

        {error && <InlineAlert>{error}</InlineAlert>}
      </Workspace>
    </Folder>
  );
}
