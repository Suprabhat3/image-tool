"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileType, Loader2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { ActionPanel, Workspace } from "@/components/ui/Workspace";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import { convertDocxToPdf, isDocxFile } from "@/utils/pdfProcessor";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/docs-to-pdf";

export default function DocsToPdfConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [working, setWorking] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  useUnsavedChanges((!!file && !result) || (!!result && !downloaded));

  const loadFile = useCallback((files: File[]) => {
    const f = files[0];
    if (!f) return;
    setFile(f);
    setResult(null);
    setError(null);
  }, []);

  useEffect(() => {
    const handed = takeHandoff(HREF);
    if (handed.length) loadFile(handed);
  }, [loadFile]);

  // FileDrop accepts every Word file; the converter reads only .docx, so say so right away.
  const isOldDoc = !!file && !isDocxFile(file);

  const convert = async () => {
    if (!file || isOldDoc) return;
    setWorking(true);
    setProgress(null);
    setError(null);
    try {
      const out = await convertDocxToPdf(file, (done, total) => setProgress({ done, total }));
      setResult(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const reason = err instanceof Error ? err.message : "";
      const msg = /is empty/i.test(reason)
        ? `“${file.name}” looks empty. Check that it’s the right document, then retry.`
        : `“${file.name}” couldn’t be converted. It may be damaged or password-protected. Open it in Word or Google Docs, save a new copy as .docx, then retry.`;
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
    }
  };

  const reset = () => {
    setFile(null);
    setResult(null);
    setError(null);
    setDownloaded(false);
  };

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    return (
      <ResultCard
        title="Your PDF is ready"
        summary={`Made from “${file.name}”. Check the pages below before you send it.`}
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
          <ConfirmAction
            label="Convert another"
            confirmLabel="Clear this file"
            question={downloaded ? "This document will be cleared from the page." : "You haven’t downloaded the PDF yet."}
            onConfirm={reset}
          />
        }
      >
        <PdfPreview file={result} label="Your PDF" maxPages={12} />
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="Word to PDF" drawer="pdf">
        <FileDrop
          accept={["word"]}
          onFiles={loadFile}
          title="Drop the Word document to turn into a PDF"
          hint="Word .docx files."
          buttonLabel="Choose a document"
        />
      </Folder>
    );
  }

  /* ---------------------------- Settings -------------------------- */
  const ledger = (
    <FileLedger
      caption="Document to convert"
      items={[
        {
          id: "src",
          name: file.name,
          size: file.size,
          status: isOldDoc ? "Old format" : undefined,
          statusTone: isOldDoc ? "error" : "neutral",
        },
      ]}
      onRemove={working ? undefined : reset}
    />
  );

  if (isOldDoc) {
    return (
      <Folder tab="Word to PDF" drawer="pdf">
        <div className="space-y-6">
          {ledger}
          <InlineAlert title={`“${file.name}” is in the older .doc format`}>
            This tool reads .docx files only. Open it in Word, LibreOffice or Google Docs, choose Save As, pick “Word
            Document (.docx)”, then choose the new copy here.
          </InlineAlert>
        </div>
      </Folder>
    );
  }

  return (
    <Folder tab="Word to PDF" drawer="pdf">
      <Workspace
        aside={
          <ActionPanel
            title="Your PDF"
            summary={[{ label: "Pages", value: "Same as in your document" }]}
            status={
              working && (
                <p role="status" className="text-sm text-ink-2">
                  {progress
                    ? `Drawing page ${Math.min(progress.done + 1, progress.total)} of ${progress.total} on this device…`
                    : "Laying out your document on this device. Long documents can take a little while…"}
                </p>
              )
            }
          >
            <Button size="lg" onClick={convert} disabled={working}>
              {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <FileType aria-hidden className="size-5" />}
              {working ? "Converting…" : "Convert to PDF"}
            </Button>
          </ActionPanel>
        }
      >
        {ledger}

        <InlineAlert tone="info" title="What to expect">
          The PDF looks like your document, with its own page size, margins, headers and footers, tables, pictures and
          charts. Tracked changes appear as accepted. Fonts this device doesn’t have are replaced by similar ones, so a
          line or page break can shift slightly.
        </InlineAlert>

        {error && <InlineAlert>{error}</InlineAlert>}
      </Workspace>
    </Folder>
  );
}
