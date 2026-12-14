"use client";

import React, { useCallback, useEffect, useId, useState } from "react";
import { Download, FileType, Loader2 } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { Help, Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { takeHandoff } from "@/lib/handoff";
import { convertHtmlStringToPdf, convertMarkdownToPdf } from "@/utils/officeToPdf";
import type { PageOrientation, PageSize } from "@/utils/pdfProcessor";
import { downloadFile } from "@/utils/download";
import { formatBytes } from "@/utils/files";

type Mode = "html" | "markdown";

interface Props {
  mode: Mode;
}

const COPY = {
  html: {
    href: "/html-to-pdf",
    tab: "HTML to PDF",
    label: "Your HTML",
    help: "Paste HTML, or load an .html file. Inline styles and <style> blocks are used; pictures and stylesheets on other websites may not load.",
    empty: "Paste or type some HTML first.",
    example: `<h1>Quarterly update</h1>\n<p>Sales grew <strong>12%</strong> this quarter.</p>\n<ul>\n  <li>New office opened</li>\n  <li>Two new hires</li>\n</ul>`,
  },
  markdown: {
    href: "/markdown-to-pdf",
    tab: "Markdown to PDF",
    label: "Your Markdown",
    help: "Paste Markdown, or load a .md or .txt file. Headings, lists, tables, quotes and code blocks are styled for you.",
    empty: "Paste or type some Markdown first.",
    example: `# Meeting notes\n\nAgreed on **three** next steps:\n\n1. Draft the budget\n2. Book the venue\n3. Send invites\n\n> Next meeting: Friday`,
  },
} as const;

export default function HtmlMarkdownToPdfTool({ mode }: Props) {
  const copy = COPY[mode];
  const textareaId = useId();
  const helpId = useId();
  const [content, setContent] = useState("");
  const [sourceName, setSourceName] = useState<string | null>(null);
  const [pageSize, setPageSize] = useState<PageSize>("a4");
  const [orientation, setOrientation] = useState<PageOrientation>("portrait");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  useUnsavedChanges((!!content.trim() && !result) || (!!result && !downloaded));

  const loadFile = useCallback(async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    try {
      setContent(await f.text());
      setSourceName(f.name);
      setResult(null);
      setError(null);
    } catch {
      const msg = `“${f.name}” couldn’t be read. Try opening it and copying the text in instead.`;
      setError(msg);
      toast(msg);
    }
  }, []);

  useEffect(() => {
    const handed = takeHandoff(copy.href);
    if (handed.length) void loadFile(handed);
  }, [copy.href, loadFile]);

  const outputName = `${sourceName ? sourceName.replace(/\.[^/.]+$/, "") : "document"}.pdf`;

  const convert = async () => {
    if (!content.trim()) return;
    setWorking(true);
    setError(null);
    try {
      const options = { pageSize, orientation, margin: 10 };
      const out =
        mode === "html"
          ? await convertHtmlStringToPdf(content, options, outputName)
          : await convertMarkdownToPdf(content, options, outputName);
      setResult(out);
      setDownloaded(false);
    } catch (err) {
      console.error(err);
      const msg =
        err instanceof Error && /empty/i.test(err.message)
          ? "There’s nothing to show. Add some text and try again."
          : "This couldn’t be turned into a PDF. Check for unfinished tags or very large pictures, then try again.";
      setError(msg);
      toast(msg);
    } finally {
      setWorking(false);
    }
  };

  const reset = () => {
    setContent("");
    setSourceName(null);
    setResult(null);
    setError(null);
    setDownloaded(false);
  };

  /* ---------------------------- Result ---------------------------- */
  if (result) {
    return (
      <ResultCard
        title="Your PDF is ready"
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
              Edit and convert again
            </Button>
            <ConfirmAction
              label="Start over"
              confirmLabel="Clear everything"
              question={downloaded ? "Your text will be cleared." : "You haven’t downloaded the PDF yet."}
              onConfirm={reset}
            />
          </>
        }
      >
        <PdfPreview file={result} label="Your PDF" maxPages={12} />
      </ResultCard>
    );
  }

  /* ---------------------------- Editor ---------------------------- */
  return (
    <Folder tab={copy.tab} drawer="pdf">
      <div className="space-y-6">
        <div>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <label htmlFor={textareaId} className="text-sm font-bold text-ink">
              {copy.label}
              {sourceName && <span className="ml-2 font-type font-bold text-ink-3">· {sourceName}</span>}
            </label>
            {!content && (
              <Button variant="quiet" size="sm" onClick={() => setContent(copy.example)}>
                Fill in an example
              </Button>
            )}
          </div>
          <textarea
            id={textareaId}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={14}
            spellCheck={mode === "markdown"}
            aria-describedby={helpId}
            placeholder={copy.example}
            className="block w-full resize-y rounded-md border border-rule-strong bg-white px-4 py-3 font-mono text-sm leading-relaxed text-ink placeholder:text-ink-3/70 focus:border-ink focus:ring-2 focus:ring-pdf/30 focus:outline-none"
          />
          <Help id={helpId}>{copy.help}</Help>
        </div>

        <FileDrop
          accept={[mode]}
          compact
          onFiles={loadFile}
          title={mode === "html" ? "Or load an .html file" : "Or load a .md file"}
          buttonLabel="Choose a file"
        />

        <div className="grid gap-5 sm:grid-cols-2">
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
              { value: "portrait", label: "Portrait", description: "Tall" },
              { value: "landscape", label: "Landscape", description: "Wide" },
            ]}
          />
        </div>

        <Help>The PDF pages are pictures of your content, so text can’t be selected or searched.</Help>

        {error && <InlineAlert>{error}</InlineAlert>}

        <div className="flex flex-col gap-3 border-t border-rule pt-5 sm:flex-row sm:items-center">
          <Button size="lg" onClick={convert} disabled={working || !content.trim()} aria-describedby="markup-status">
            {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <FileType aria-hidden className="size-5" />}
            {working ? "Converting…" : "Convert to PDF"}
          </Button>
          <p id="markup-status" role="status" className="text-sm text-ink-2">
            {working ? "Laying out your pages on this device…" : !content.trim() ? copy.empty : null}
          </p>
          {content && !working && (
            <div className="sm:ml-auto">
              <ConfirmAction
                label="Clear"
                confirmLabel="Clear text"
                question="Your text will be removed."
                onConfirm={reset}
                size="sm"
              />
            </div>
          )}
        </div>
      </div>
    </Folder>
  );
}
