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
import { Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { usePaperSize } from "@/hooks/usePaperSize";
import { takeHandoff } from "@/lib/handoff";
import { convertExcelToPdf, convertPptxToPdf } from "@/utils/officeToPdf";
import type { ExcelPdfOptions } from "@/utils/excelToPdf";
import type { PageOrientation, PageSize } from "@/utils/pdfProcessor";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

type OfficeType = "pptx" | "excel";

interface Props {
  type: OfficeType;
}

const COPY = {
  pptx: {
    href: "/ppt-to-pdf",
    tab: "PowerPoint to PDF",
    noun: "presentation",
    drop: "Drop the presentation to turn into a PDF",
    hint: "PowerPoint .pptx files.",
    expect:
      "Each slide becomes one page that looks like the slide, with its design, pictures, tables and charts. Animations and videos become still pictures. Fonts this device doesn’t have, and some special effects, can look slightly different.",
  },
  excel: {
    href: "/excel-to-pdf",
    tab: "Excel to PDF",
    noun: "spreadsheet",
    drop: "Drop the spreadsheet to turn into a PDF",
    hint: "Excel .xlsx, .xls or .csv files.",
    expect:
      "Every visible sheet comes across with its colours, borders, column widths, pictures and charts. Sheets that are too wide are shrunk to fit the page. Older .xls files keep values and sizes only, and .csv files have no formatting. Fonts this device doesn’t have are replaced by similar ones.",
  },
} as const;

export default function OfficeToPdfTool({ type }: Props) {
  const copy = COPY[type];
  const [file, setFile] = useState<File | null>(null);
  const [pageSize, setPageSize] = usePaperSize<PageSize>();
  const [orientation, setOrientation] = useState<PageOrientation>("landscape");
  const [layout, setLayout] = useState<ExcelPdfOptions["layout"]>("file");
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
    const handed = takeHandoff(copy.href);
    if (handed.length) loadFile(handed);
  }, [copy.href, loadFile]);

  const convert = async () => {
    if (!file) return;
    setWorking(true);
    setProgress(null);
    setError(null);
    try {
      const onProgress = (done: number, total: number) => setProgress({ done, total });
      const out =
        type === "pptx"
          ? await convertPptxToPdf(file, onProgress)
          : await convertExcelToPdf(file, { layout, pageSize, orientation }, onProgress);
      setResult(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const reason = err instanceof Error && err.message ? err.message : "";
      const msg = `“${file.name}” couldn’t be converted. ${
        /no slides/i.test(reason)
          ? "No slides were found in it."
          : /empty/i.test(reason)
            ? "It looks empty."
            : `It may be damaged, password-protected, or saved in an older format. Open it and save it again as ${type === "pptx" ? ".pptx" : ".xlsx"}, then retry.`
      }`;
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
        summary={`Made from “${file.name}”.`}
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
            {type === "excel" && (
              <Button variant="secondary" onClick={() => setResult(null)}>
                Change page setup
              </Button>
            )}
            <ConfirmAction
              label="Convert another"
              confirmLabel="Clear this file"
              question={downloaded ? "This file will be cleared from the page." : "You haven’t downloaded the PDF yet."}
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
      <Folder tab={copy.tab} drawer="pdf">
        <FileDrop
          accept={[type === "pptx" ? "powerpoint" : "excel"]}
          onFiles={loadFile}
          title={copy.drop}
          hint={copy.hint}
          buttonLabel={`Choose a ${copy.noun}`}
        />
      </Folder>
    );
  }

  /* ---------------------------- Settings -------------------------- */
  return (
    <Folder tab={copy.tab} drawer="pdf">
      <Workspace
        aside={
          <ActionPanel
            title="Your PDF"
            summary={
              type === "pptx"
                ? [{ label: "Pages", value: "Same size as your slides" }]
                : layout === "file"
                  ? [{ label: "Pages", value: "As saved in the file" }]
                  : [
                    { label: "Paper", value: pageSize === "letter" ? "Letter" : pageSize.toUpperCase() },
                    { label: "Direction", value: orientation === "portrait" ? "Portrait" : "Landscape" },
                  ]
            }
            status={
              working && (
                <p role="status" className="text-sm text-ink-2">
                  {progress
                    ? `Drawing ${type === "pptx" ? "slide" : "page"} ${Math.min(progress.done + 1, progress.total)} of ${progress.total} on this device…`
                    : `Laying out your ${copy.noun} on this device. Big files can take a little while…`}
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
        <FileLedger
          caption={type === "pptx" ? "Presentation to convert" : "Spreadsheet to convert"}
          items={[{ id: "src", name: file.name, size: file.size }]}
          onRemove={working ? undefined : reset}
        />

        <InlineAlert tone="info" title="What to expect">
          {copy.expect}
        </InlineAlert>

        {type === "excel" && (
          <Segmented<ExcelPdfOptions["layout"]>
            label="Page layout"
            value={layout}
            onChange={setLayout}
            columns={2}
            options={[
              { value: "file", label: "As saved in the file", description: "Uses its print settings" },
              { value: "custom", label: "Choose myself", description: "Fits sheets to the paper you pick" },
            ]}
          />
        )}

        {type === "excel" && layout === "custom" && (
          <div className="grid gap-5 md:grid-cols-2">
            <Segmented<PageSize>
              label="Paper size"
              value={pageSize}
              onChange={setPageSize}
              columns={2}
              options={[
                { value: "a4", label: "A4", description: "Most countries" },
                { value: "letter", label: "Letter", description: "US and Canada" },
              ]}
            />
            <Segmented<PageOrientation>
              label="Page direction"
              value={orientation}
              onChange={setOrientation}
              columns={2}
              options={[
                { value: "landscape", label: "Landscape", description: "Wide" },
                { value: "portrait", label: "Portrait", description: "Tall" },
              ]}
            />
          </div>
        )}

        {error && <InlineAlert>{error}</InlineAlert>}
      </Workspace>
    </Folder>
  );
}
