"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { Download, FileType, FolderOpen, Loader2 } from "lucide-react";
import PdfPreview from "@/components/ui/PdfPreview";
import ResultCard from "@/components/ui/ResultCard";
import { Button } from "@/components/ui/Button";
import { Folder } from "@/components/ui/Folder";
import { Advanced, Help, Segmented } from "@/components/ui/Controls";
import { DocPreview } from "@/components/ui/DocPreview";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import { toast } from "@/components/Toaster";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { usePaperSize } from "@/hooks/usePaperSize";
import { takeHandoff } from "@/lib/handoff";
import { cn } from "@/lib/cn";
import { convertHtmlStringToPdf, convertMarkdownToPdf } from "@/utils/officeToPdf";
import { HTML_DOC_CSS, MARKDOWN_DOC_CSS, markdownToHtml, prepareHtmlDocument, stripActiveContent } from "@/utils/markdownStyles";
import type { PageOrientation, PageSize, PDFOptions } from "@/utils/pdfProcessor";
import { downloadFile } from "@/utils/download";
import { acceptAttribute, describeKinds, fileMatches, formatBytes } from "@/utils/files";

type Mode = "html" | "markdown";
type MarginChoice = "narrow" | "normal" | "wide";
type View = "write" | "preview";

interface Props {
  mode: Mode;
}

const MARGIN_MM: Record<MarginChoice, number> = { narrow: 12, normal: 20, wide: 25 };
const PREVIEW_DELAY_MS = 150;

const COPY = {
  html: {
    href: "/html-to-pdf",
    tab: "HTML to PDF",
    label: "Your HTML",
    help: (
      <>
        Paste HTML, or open an .html file. Your inline styles and <code className="font-type">&lt;style&gt;</code> blocks
        are used; pictures and stylesheets on other websites may not load. To start a new page, add{" "}
        <code className="font-type">&lt;div style=&quot;break-after: page&quot;&gt;&lt;/div&gt;</code>.
      </>
    ),
    empty: "Paste or type some HTML first.",
    fileLabel: "Open an .html file",
    example: `<h1>Quarterly update</h1>\n<p>Sales grew <strong>12%</strong> this quarter.</p>\n<h2>Highlights</h2>\n<ul>\n  <li>New office opened</li>\n  <li>Two new hires</li>\n</ul>\n<table>\n  <tr><th>Region</th><th>Sales</th></tr>\n  <tr><td>North</td><td>$48,000</td></tr>\n  <tr><td>South</td><td>$39,500</td></tr>\n</table>`,
  },
  markdown: {
    href: "/markdown-to-pdf",
    tab: "Markdown to PDF",
    label: "Your Markdown",
    help: (
      <>
        Paste Markdown, or open a .md or .txt file. Headings, lists, checklists, tables, quotes and code are styled for
        you. To start a new page, type <code className="font-type">\pagebreak</code> on a line of its own.
      </>
    ),
    empty: "Paste or type some Markdown first.",
    fileLabel: "Open a .md file",
    example: `# Meeting notes\n\nAgreed on **three** next steps, with *owners* named:\n\n1. Draft the budget\n2. Book the venue\n3. Send invites\n\n## To do\n\n- [x] Share the agenda\n- [ ] Confirm catering\n\n| Task | Owner | Due |\n| --- | --- | --- |\n| Budget | Priya | Mon |\n| Venue | Sam | Wed |\n\n> Next meeting: Friday at 10:00`,
  },
} as const;

function renderSource(mode: Mode, source: string): string {
  try {
    return stripActiveContent(mode === "markdown" ? markdownToHtml(source) : prepareHtmlDocument(source));
  } catch {
    return "";
  }
}

export default function HtmlMarkdownToPdfTool({ mode }: Props) {
  const copy = COPY[mode];
  const textareaId = useId();
  const helpId = useId();
  const statusId = useId();
  const writeTabId = useId();
  const previewTabId = useId();
  const writePanelId = useId();
  const previewPanelId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [content, setContent] = useState("");
  const [sourceName, setSourceName] = useState<string | null>(null);
  const [pageSize, setPageSize] = usePaperSize<PageSize>();
  const [orientation, setOrientation] = useState<PageOrientation>("portrait");
  const [marginChoice, setMarginChoice] = useState<MarginChoice>("normal");
  const [view, setView] = useState<View>("write");
  const [previewHtml, setPreviewHtml] = useState("");
  const [pageCount, setPageCount] = useState(1);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);
  const [downloaded, setDownloaded] = useState(false);

  useUnsavedChanges((!!content.trim() && !result) || (!!result && !downloaded));

  const hasContent = !!content.trim();
  const options: PDFOptions = useMemo(
    () => ({ pageSize, orientation, margin: MARGIN_MM[marginChoice] }),
    [pageSize, orientation, marginChoice],
  );

  // Live preview: re-render shortly after typing pauses. With nothing typed yet, show the example.
  useEffect(() => {
    const source = content.trim() ? content : copy.example;
    const t = window.setTimeout(() => setPreviewHtml(renderSource(mode, source)), PREVIEW_DELAY_MS);
    return () => window.clearTimeout(t);
  }, [content, copy.example, mode]);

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

  const takeFiles = (files: File[]) => {
    const f = files[0];
    if (!f) return;
    if (!fileMatches(f, mode)) {
      const msg = `“${f.name}” can’t be used here. This tool takes ${describeKinds([mode])}.`;
      setError(msg);
      toast(msg);
      return;
    }
    void loadFile([f]);
  };

  const outputName = `${sourceName ? sourceName.replace(/\.[^/.]+$/, "") : "document"}.pdf`;

  const convert = async () => {
    if (!content.trim() || working) return;
    setWorking(true);
    setError(null);
    try {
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
  const paperName = pageSize === "letter" ? "Letter" : pageSize.toUpperCase();
  const tabClass = (active: boolean) =>
    cn(
      "target rounded-md border px-3 text-sm font-semibold transition-colors",
      active ? "border-ink bg-ink text-white" : "border-rule-strong bg-card text-ink hover:border-ink",
    );
  const paneHeight = "h-[60vh] min-h-80 lg:h-[min(72vh,48rem)]";

  return (
    <Folder tab={copy.tab} drawer="pdf">
      <div className="space-y-5">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={textareaId} className="text-sm font-bold text-ink">
            {copy.label}
            {sourceName && <span className="ml-2 font-type font-bold text-ink-3">· {sourceName}</span>}
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {!hasContent && (
              <Button variant="quiet" size="sm" onClick={() => setContent(copy.example)}>
                Try an example
              </Button>
            )}
            <Button variant="secondary" size="sm" onClick={() => fileInputRef.current?.click()}>
              <FolderOpen aria-hidden className="size-4" />
              {copy.fileLabel}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept={acceptAttribute([mode])}
              className="sr-only"
              tabIndex={-1}
              aria-hidden="true"
              onChange={(e) => {
                takeFiles(Array.from(e.target.files ?? []));
                e.target.value = "";
              }}
            />
          </div>
        </div>

        {/* Phones: one pane at a time */}
        <div role="tablist" aria-label="Editor view" className="grid grid-cols-2 gap-2 lg:hidden">
          <button
            type="button"
            role="tab"
            id={writeTabId}
            aria-selected={view === "write"}
            aria-controls={writePanelId}
            onClick={() => setView("write")}
            className={tabClass(view === "write")}
          >
            Write
          </button>
          <button
            type="button"
            role="tab"
            id={previewTabId}
            aria-selected={view === "preview"}
            aria-controls={previewPanelId}
            onClick={() => setView("preview")}
            className={tabClass(view === "preview")}
          >
            Preview
          </button>
        </div>

        <div className="grid gap-5 lg:grid-cols-2 lg:gap-6">
          {/* Write */}
          <div
            id={writePanelId}
            role="tabpanel"
            aria-labelledby={writeTabId}
            className={cn("min-w-0", view !== "write" && "hidden", "lg:block")}
          >
            <textarea
              id={textareaId}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  e.preventDefault();
                  void convert();
                }
              }}
              onDragOver={(e) => {
                if (e.dataTransfer.types.includes("Files")) e.preventDefault();
              }}
              onDrop={(e) => {
                const files = Array.from(e.dataTransfer.files ?? []);
                if (files.length) {
                  e.preventDefault();
                  takeFiles(files);
                }
              }}
              spellCheck={mode === "markdown"}
              aria-describedby={helpId}
              placeholder={copy.example}
              className={cn(
                paneHeight,
                "block w-full resize-none rounded-md border border-rule-strong bg-white px-4 py-3 font-mono text-sm leading-relaxed text-ink placeholder:text-ink-3/70 focus:border-ink focus:ring-2 focus:ring-pdf/30 focus:outline-none",
              )}
            />
            <Help id={helpId}>{copy.help}</Help>
          </div>

          {/* Preview */}
          <div
            id={previewPanelId}
            role="tabpanel"
            aria-labelledby={previewTabId}
            className={cn("min-w-0", view !== "preview" && "hidden", "lg:block")}
          >
            <div className={cn(paneHeight, "overflow-y-auto rounded-md border border-rule bg-rule/45 p-3 sm:p-5")}>
              <div className={cn(!hasContent && "opacity-60")}>
                <DocPreview
                  html={previewHtml}
                  css={mode === "markdown" ? MARKDOWN_DOC_CSS : HTML_DOC_CSS}
                  options={options}
                  label={hasContent ? "Preview of your PDF" : "Preview of the example"}
                  onPageCount={setPageCount}
                />
              </div>
            </div>
            <p className="mt-1.5 text-sm leading-snug text-ink-3" aria-live="polite">
              {hasContent ? (
                <>
                  <span className="font-semibold text-ink-2">
                    {paperName} · {orientation === "portrait" ? "Portrait" : "Landscape"} · {MARGIN_MM[marginChoice]} mm
                    margins
                  </span>
                  {" · "}
                  {pageCount === 1 ? "1 page" : `${pageCount} pages`}
                </>
              ) : (
                "This is how the example would look. Start typing to see your own."
              )}
            </p>
          </div>
        </div>

        {/* Settings */}
        <div className="grid gap-5 sm:grid-cols-2">
          <Segmented<PageSize>
            label="Paper size"
            value={pageSize}
            onChange={setPageSize}
            columns={2}
            options={[
              { value: "a4", label: "A4" },
              { value: "letter", label: "Letter" },
            ]}
          />
          <Segmented<PageOrientation>
            label="Page direction"
            value={orientation}
            onChange={setOrientation}
            columns={2}
            options={[
              { value: "portrait", label: "Portrait" },
              { value: "landscape", label: "Landscape" },
            ]}
          />
        </div>

        <Advanced>
          <Segmented<MarginChoice>
            label="Margins"
            value={marginChoice}
            onChange={setMarginChoice}
            columns={3}
            options={[
              { value: "narrow", label: "Narrow", description: "12 mm" },
              { value: "normal", label: "Normal", description: "20 mm" },
              { value: "wide", label: "Wide", description: "25 mm" },
            ]}
            help="The white border around the text on every page."
          />
        </Advanced>

        <Help>The PDF pages are pictures of your content, so text can’t be selected or searched.</Help>

        {error && <InlineAlert>{error}</InlineAlert>}

        <div className="flex flex-col gap-3 border-t border-rule pt-5 sm:flex-row sm:items-center">
          <Button size="lg" onClick={convert} disabled={working || !hasContent} aria-describedby={statusId}>
            {working ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <FileType aria-hidden className="size-5" />}
            {working ? "Creating…" : "Create PDF"}
          </Button>
          <p id={statusId} role="status" className="text-sm text-ink-2">
            {working ? "Laying out your pages on this device…" : !hasContent ? copy.empty : null}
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
