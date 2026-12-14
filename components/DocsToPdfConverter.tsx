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
import { Advanced, NumberSlider, Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { usePaperSize } from "@/hooks/usePaperSize";
import { takeHandoff } from "@/lib/handoff";
import { convertDocxToPdf, isDocxFile, type PageOrientation, type PageSize } from "@/utils/pdfProcessor";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/docs-to-pdf";

const PAPER_LABEL: Record<PageSize, string> = { a4: "A4", letter: "Letter", a3: "A3", a5: "A5" };

export default function DocsToPdfConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [pageSize, setPageSize] = usePaperSize<PageSize>();
  const [orientation, setOrientation] = useState<PageOrientation>("portrait");
  // Real page margins (like Word’s “Normal”), applied equally on all four sides.
  const [margin, setMargin] = useState(20);
  const [working, setWorking] = useState(false);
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
    setError(null);
    try {
      const out = await convertDocxToPdf(file, { pageSize, orientation, margin });
      if (out.size < 500) throw new Error("empty");
      setResult(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const reason = err instanceof Error ? err.message : "";
      const msg = /empty|readable/i.test(reason)
        ? `No readable text was found in “${file.name}”. If it’s mostly pictures or text boxes, try saving it as PDF from Word instead.`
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
          <>
            <Button variant="secondary" onClick={() => setResult(null)}>
              Change page setup
            </Button>
            <ConfirmAction
              label="Convert another"
              confirmLabel="Clear this file"
              question={downloaded ? "This document will be cleared from the page." : "You haven’t downloaded the PDF yet."}
              onConfirm={reset}
            />
          </>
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
            summary={[
              { label: "Paper", value: PAPER_LABEL[pageSize] },
              { label: "Direction", value: orientation === "portrait" ? "Portrait" : "Landscape" },
              { label: "Margins", value: <span className="font-type tabular">{margin} mm</span> },
            ]}
            status={
              working && (
                <p role="status" className="text-sm text-ink-2">
                  Laying out your document on this device. Long documents can take a little while…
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
          Headings, paragraphs, lists, tables and pictures come across. Page headers and footers, columns, text boxes and
          exact fonts are not kept, so page breaks may fall in different places. The PDF pages are pictures of the content,
          so text can’t be selected or searched.
        </InlineAlert>

        <div className="grid gap-5 md:grid-cols-2">
          <Segmented<PageSize>
            label="Paper size"
            value={pageSize}
            onChange={setPageSize}
            columns={2}
            options={[
              { value: "a4", label: "A4", description: "Most countries" },
              { value: "letter", label: "Letter", description: "US and Canada" },
              { value: "a3", label: "A3", description: "Twice A4" },
              { value: "a5", label: "A5", description: "Half A4" },
            ]}
          />
          <Segmented<PageOrientation>
            label="Page direction"
            value={orientation}
            onChange={setOrientation}
            columns={2}
            options={[
              { value: "portrait", label: "Portrait", description: "Tall" },
              { value: "landscape", label: "Landscape", description: "Wide" },
            ]}
          />
        </div>

        <Advanced label="Margins">
          <NumberSlider
            label="Margin"
            value={margin}
            onChange={setMargin}
            min={5}
            max={35}
            step={1}
            unit="mm"
            presets={[12, 20, 25]}
            help="White space on all four sides of every page. 20 mm is a normal document margin; 12 mm fits more on a page."
          />
        </Advanced>

        {error && <InlineAlert>{error}</InlineAlert>}
      </Workspace>
    </Folder>
  );
}
