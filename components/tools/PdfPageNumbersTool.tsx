"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Hash, Loader2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger from "@/components/ui/FileLedger";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { ActionPanel, Workspace } from "@/components/ui/Workspace";
import { Advanced, NumberSlider, Segmented, TextField } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import {
  addPageNumbersAndHeaders,
  inspectPdf,
  type PageNumberPosition,
  type PdfInspection,
} from "@/utils/pdfProcessor";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

const HREF = "/pdf-page-numbers";

const POSITIONS: { value: PageNumberPosition; label: string }[] = [
  { value: "top-left", label: "Top left" },
  { value: "top-center", label: "Top centre" },
  { value: "top-right", label: "Top right" },
  { value: "bottom-left", label: "Bottom left" },
  { value: "bottom-center", label: "Bottom centre" },
  { value: "bottom-right", label: "Bottom right" },
];

export default function PdfPageNumbersTool() {
  const [file, setFile] = useState<File | null>(null);
  const [info, setInfo] = useState<PdfInspection | null>(null);
  const [position, setPosition] = useState<PageNumberPosition>("bottom-center");
  const [startText, setStartText] = useState("1");
  const [skipCover, setSkipCover] = useState(false);
  const [headerText, setHeaderText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [fontSize, setFontSize] = useState(10);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  useUnsavedChanges((!!file && !result) || (!!result && !downloaded));

  const startNumber = Number(startText);
  const startError =
    startText.trim() === "" || !Number.isInteger(startNumber) || startNumber < 0
      ? "Enter a whole number, like 1."
      : null;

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

  const apply = async () => {
    if (!file || startError) return;
    setWorking(true);
    setError(null);
    try {
      const out = await addPageNumbersAndHeaders(file, {
        position,
        headerText: headerText.trim(),
        footerText: footerText.trim(),
        startNumber,
        fontSize,
        skipFirstPage: skipCover,
      });
      setResult(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg = "Page numbers couldn’t be added. The PDF may be damaged, or too large for this device’s memory. Close other tabs and retry, or open the PDF and save a new copy.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
    }
  };

  const reset = () => {
    setFile(null);
    setInfo(null);
    setResult(null);
    setError(null);
    setDownloaded(false);
  };

  const pages = info?.pages ?? 0;
  const lastNumber = startNumber + pages - 1 - (skipCover ? 1 : 0);

  /* ---------------------------- Result ---------------------------- */
  if (file && result) {
    return (
      <ResultCard
        title="Page numbers added"
        summary={
          pages
            ? `Numbered ${skipCover ? `pages 2–${pages}` : `all ${pages} pages`}, from ${startNumber} to ${lastNumber}.`
            : undefined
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
            Download numbered PDF
            <span className="font-type text-sm font-bold text-white/80 tabular">· {formatBytes(result.size)}</span>
          </Button>
        }
        secondary={
          <>
            <Button variant="secondary" onClick={() => setResult(null)}>
              Change settings
            </Button>
            <ConfirmAction
              label="Number another PDF"
              confirmLabel="Clear this PDF"
              question={downloaded ? "This PDF will be cleared from the page." : "You haven’t downloaded the numbered PDF yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        <PdfPreview file={result} label="Numbered PDF" maxPages={12} />
      </ResultCard>
    );
  }

  /* ---------------------------- Empty ----------------------------- */
  if (!file) {
    return (
      <Folder tab="Page numbers" drawer="pdf">
        <FileDrop
          accept={["pdf"]}
          onFiles={loadFile}
          title="Drop the PDF to number"
          hint="Choose where the numbers go next."
          buttonLabel="Choose a PDF"
          largeFileMB={80}
        />
      </Folder>
    );
  }

  /* ---------------------------- Settings -------------------------- */
  const status = !info
    ? "Checking…"
    : info.problem === "encrypted"
      ? "Locked"
      : info.problem
        ? "Can’t open"
        : `${info.pages} ${info.pages === 1 ? "page" : "pages"}`;

  const ledger = (
    <FileLedger
      caption="PDF to number"
      items={[{ id: "src", name: file.name, size: file.size, status, statusTone: info?.problem ? "error" : "neutral" }]}
      onRemove={working ? undefined : reset}
    />
  );

  if (!info || info.problem) {
    return (
      <Folder tab="Page numbers" drawer="pdf">
        <div className="space-y-6">
          {ledger}
          {info?.problem && (
            <InlineAlert title={`“${file.name}” can’t be numbered`}>
              {info.problem === "encrypted"
                ? "It’s password-protected. Open it, save a copy without a password (Print to PDF works), then choose that copy."
                : "It doesn’t open as a PDF. It may be damaged or only partly downloaded. Try downloading it again. If it’s very large, this device may not have enough memory to open it."}
            </InlineAlert>
          )}
        </div>
      </Folder>
    );
  }

  const positionLabel = POSITIONS.find((p) => p.value === position)?.label ?? "";

  return (
    <Folder tab="Page numbers" drawer="pdf">
      <Workspace
        aside={
          <ActionPanel
            title="Your numbered PDF"
            summary={[
              { label: "Position", value: positionLabel },
              {
                label: "Numbers",
                value: startError ? "–" : <span className="font-type tabular">{startNumber} to {lastNumber}</span>,
              },
              { label: "Cover page", value: skipCover ? "Left blank" : "Numbered" },
            ]}
            status={
              working && (
                <p role="status" className="text-sm text-ink-2">
                  Numbering {pages} pages on this device…
                </p>
              )
            }
          >
            <Button size="lg" onClick={apply} disabled={working || !!startError}>
              {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <Hash aria-hidden className="size-5" />}
              {working ? "Adding numbers…" : "Add page numbers"}
            </Button>
          </ActionPanel>
        }
      >
        {ledger}

        <PdfPreview file={file} label="Your pages" maxPages={8} strip />

        <Segmented<PageNumberPosition>
          label="Where should the numbers go?"
          value={position}
          onChange={setPosition}
          columns={3}
          options={POSITIONS}
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <TextField
            label="First number"
            type="number"
            inputMode="numeric"
            min={0}
            value={startText}
            onChange={(e) => setStartText(e.target.value)}
            error={startError}
            help={!startError && pages ? `Numbers run ${startNumber} to ${lastNumber}.` : undefined}
          />
          <Segmented<"all" | "skip">
            label="Cover page"
            value={skipCover ? "skip" : "all"}
            onChange={(v) => setSkipCover(v === "skip")}
            columns={2}
            options={[
              { value: "all", label: "Number it" },
              { value: "skip", label: "Leave blank" },
            ]}
            help={skipCover ? "Page 1 gets no number; page 2 starts the count." : undefined}
          />
        </div>

        <Advanced label="Header, footer and size">
          <TextField
            label="Header text"
            value={headerText}
            onChange={(e) => setHeaderText(e.target.value)}
            placeholder="e.g. Project report"
            help="Optional. Printed centred at the top of every numbered page."
          />
          <TextField
            label="Footer text"
            value={footerText}
            onChange={(e) => setFooterText(e.target.value)}
            placeholder="e.g. Confidential"
            help="Optional. Printed centred near the bottom of every numbered page."
          />
          <NumberSlider label="Text size" value={fontSize} onChange={setFontSize} min={6} max={24} unit="pt" />
        </Advanced>

        {error && <InlineAlert>{error}</InlineAlert>}
      </Workspace>
    </Folder>
  );
}
