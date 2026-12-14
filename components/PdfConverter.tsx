"use client";

import React, { useEffect, useState } from "react";
import { Download, FileText, Loader2, Pencil } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import FileLedger, { type LedgerItem } from "@/components/ui/FileLedger";
import { Folder } from "@/components/ui/Folder";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Advanced, NumberSlider, Segmented } from "@/components/ui/Controls";
import { ConfirmAction, InlineAlert } from "@/components/ui/Feedback";
import ResultCard from "@/components/ui/ResultCard";
import PdfPreview from "@/components/ui/PdfPreview";
import { useObjectUrl } from "@/hooks/useObjectUrl";
import { toast } from "@/components/Toaster";
import { formatBytes } from "@/utils/files";
import { useUnsavedChanges } from "@/hooks/useUnsavedChanges";
import { usePaperSize } from "@/hooks/usePaperSize";
import { takeHandoff } from "@/lib/handoff";
import type { ImageToPdfPreset } from "@/lib/presets";
import { prepareImagesForPDF, createImagesPdf, type ImageForPDF, type PageSize } from "@/utils/pdfProcessor";
import { IMAGE_PDF_QUALITY, type ImagePdfOrientation, type ImagePdfQuality } from "@/utils/imagesToPdf";

interface PdfConverterProps {
  onCancel?: () => void;
  preset?: ImageToPdfPreset;
}

type LayoutMode = "single" | "grid";
type Page = ImageForPDF & { id: string };

let nextId = 1;

const PdfConverter: React.FC<PdfConverterProps> = ({ onCancel, preset }) => {
  const [pages, setPages] = useState<Page[]>([]);
  const [importing, setImporting] = useState<{ done: number; total: number } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<File | null>(null);

  const [pageSize, setPageSize] = usePaperSize<PageSize>(preset?.pageSize);
  // "auto" turns each page to match its photo, so nobody has to think about it.
  const [orientation, setOrientation] = useState<ImagePdfOrientation>(preset?.orientation ?? "auto");
  const [quality, setQuality] = useState<ImagePdfQuality>("balanced");
  const [margin, setMargin] = useState(10);
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("single");
  const [imagesPerRow, setImagesPerRow] = useState(2);

  useUnsavedChanges(pages.length > 0);

  const addImages = async (files: File[]) => {
    setError(null);
    setImporting({ done: 0, total: files.length });
    const failed: string[] = [];
    // One at a time, so progress is real and one bad file doesn't stop the rest.
    for (let i = 0; i < files.length; i++) {
      try {
        const [prepared] = await prepareImagesForPDF([files[i]]);
        setPages((prev) => [...prev, { ...prepared, id: `p${nextId++}` }]);
      } catch {
        failed.push(files[i].name);
      }
      setImporting({ done: i + 1, total: files.length });
    }
    setImporting(null);
    if (failed.length) {
      const msg = `We couldn’t read ${failed.length === 1 ? `“${failed[0]}”` : `${failed.length} images`}. ${
        failed.length === 1 ? "It may be damaged" : "They may be damaged"
      } or in a format this browser can’t open.`;
      setError(msg);
      toast(msg, "error");
    }
  };

  useEffect(() => {
    const waiting = takeHandoff("/pdf-converter");
    if (waiting.length) addImages(waiting);
  }, []);

  const resultUrl = useObjectUrl(result);

  const move = (from: number, to: number) =>
    setPages((prev) => {
      const copy = [...prev];
      const [m] = copy.splice(from, 1);
      copy.splice(to, 0, m);
      return copy;
    });

  const handleGeneratePDF = async () => {
    if (!pages.length) return;
    setIsProcessing(true);
    setError(null);
    try {
      const name = pages.length === 1 ? `${pages[0].file.name.replace(/\.[^/.]+$/, "") || "image"}.pdf` : "images.pdf";
      const pdf = await createImagesPdf(
        pages,
        { pageSize, orientation, margin, quality, perRow: layoutMode === "grid" ? imagesPerRow : 1 },
        name,
        (done, total) => setProgress({ done, total }),
      );
      setResult(pdf);
    } catch (err) {
      console.error(err);
      const msg = "We couldn’t create the PDF. Try fewer or smaller images; very large photos can run out of memory on phones.";
      setError(msg);
      toast(msg, "error");
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const startOver = () => {
    setPages([]);
    setResult(null);
    setError(null);
  };

  const items: LedgerItem[] = pages.map((p) => ({
    id: p.id,
    name: p.file.name,
    size: p.file.size,
    thumb: p.dataUrl,
    status: (
      <span className="font-type text-sm">
        {p.width} × {p.height}
      </span>
    ),
  }));

  const beforeTotal = pages.reduce((a, p) => a + p.file.size, 0);
  const sizeLabel = pageSize === "letter" ? "Letter" : pageSize.toUpperCase();

  if (result) {
    return (
      <Folder tab="Images to PDF" drawer="pdf">
        <ResultCard
          bare
          title="Your PDF is ready"
          summary={`${pages.length} image${pages.length === 1 ? "" : "s"} on ${sizeLabel} pages${
            orientation === "auto" ? ", each turned to fit its image" : `, ${orientation}`
          }. ${IMAGE_PDF_QUALITY[quality].label} size.`}
          before={beforeTotal}
          after={result.size}
          primary={
            resultUrl ? (
              <ButtonLink href={resultUrl} download={result.name} size="lg">
                <Download aria-hidden className="size-5" />
                Download PDF · {formatBytes(result.size)}
              </ButtonLink>
            ) : (
              <Button size="lg" disabled>
                Preparing download…
              </Button>
            )
          }
          secondary={
            <>
              <Button variant="secondary" onClick={() => setResult(null)}>
                <Pencil aria-hidden className="size-4" />
                Change pages or layout
              </Button>
              <ConfirmAction
                label="Start over"
                confirmLabel="Discard images"
                question="Your images and PDF will be cleared."
                onConfirm={startOver}
              />
            </>
          }
        >
          <PdfPreview file={result} label="Check the pages" />
        </ResultCard>
      </Folder>
    );
  }

  return (
    <Folder
      tab="Images to PDF"
      drawer="pdf"
      tabAside={
        pages.length > 0 ? (
          <span className="font-type font-bold tabular">
            {pages.length} image{pages.length === 1 ? "" : "s"}
          </span>
        ) : undefined
      }
    >
      {pages.length === 0 && !importing ? (
        <FileDrop
          accept={["image"]}
          multiple
          onFiles={addImages}
          hint="JPG, PNG, WebP or iPhone photos. Each image becomes a page."
          buttonLabel="Choose images"
          allowPaste
        />
      ) : (
        <div className="space-y-6">
          {pages.length > 0 && (
            <div>
              <p className="mb-2 text-sm text-ink-3">Pages are in this order. Use the arrows to move a page.</p>
              <FileLedger
                items={items}
                numbered
                onReorder={isProcessing ? undefined : move}
                onRemove={isProcessing ? undefined : (i) => setPages((prev) => prev.filter((_, j) => j !== i))}
                caption="Pages, in order"
              />
            </div>
          )}

          {importing ? (
            <div role="status" className="space-y-2">
              <progress value={importing.done} max={importing.total} aria-label="Adding images" />
              <p className="text-sm text-ink-2">
                Adding <span className="font-type font-bold tabular">{importing.done}</span> of{" "}
                <span className="font-type font-bold tabular">{importing.total}</span>…
              </p>
            </div>
          ) : (
            <FileDrop
              accept={["image"]}
              multiple
              compact
              onFiles={addImages}
              title="Add more images"
              hint="New pages go at the end"
              buttonLabel="Add images"
              disabled={isProcessing}
            />
          )}

          <Segmented<ImagePdfQuality>
            label="File size"
            value={quality === "original" ? ("" as ImagePdfQuality) : quality}
            onChange={setQuality}
            columns={3}
            options={[
              { value: "small", label: "Small", description: "For email and upload limits" },
              { value: "balanced", label: "Balanced", description: "Sharp on screen and paper. Recommended." },
              { value: "high", label: "High quality", description: "For printing photos" },
            ]}
          />

          <div className="grid gap-6 lg:grid-cols-2">
            <Segmented<PageSize>
              label="Page size"
              value={pageSize}
              onChange={setPageSize}
              columns={4}
              options={[
                { value: "a4", label: "A4", description: "Most countries" },
                { value: "letter", label: "Letter", description: "US and Canada" },
                { value: "a3", label: "A3", description: "Twice A4" },
                { value: "a5", label: "A5", description: "Half A4" },
              ]}
            />
            <Segmented<ImagePdfOrientation>
              label="Page direction"
              value={orientation}
              onChange={setOrientation}
              columns={3}
              options={[
                { value: "auto", label: "Auto", description: "Matches each image" },
                { value: "portrait", label: "Portrait", description: "All tall" },
                { value: "landscape", label: "Landscape", description: "All wide" },
              ]}
            />
          </div>

          <Advanced label="Layout, margins and original quality">
            <Segmented<LayoutMode>
              label="Layout"
              value={layoutMode}
              onChange={setLayoutMode}
              columns={2}
              options={[
                { value: "single", label: "One per page", description: "Each image fills a page" },
                { value: "grid", label: "Several per page", description: "Images in a grid" },
              ]}
            />
            {layoutMode === "grid" && (
              <NumberSlider
                label="Images per row"
                value={imagesPerRow}
                onChange={setImagesPerRow}
                min={2}
                max={5}
                presets={[2, 3, 4]}
              />
            )}
            <NumberSlider
              label="Margin"
              value={margin}
              onChange={setMargin}
              min={0}
              max={40}
              unit="mm"
              presets={[0, 10, 20]}
              help="White space around each page’s edge. 10 mm suits printing; 0 fills the page."
            />
            <label className="flex items-start gap-3 text-sm text-ink-2">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-pdf"
                checked={quality === "original"}
                onChange={(e) => setQuality(e.target.checked ? "original" : "balanced")}
              />
              <span>
                <span className="font-semibold text-ink">Keep images exactly as they are</span>
                <br />
                No resizing. The PDF will be about as big as all your images together.
              </span>
            </label>
          </Advanced>

          {error && <InlineAlert title="Something went wrong">{error}</InlineAlert>}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Button size="lg" onClick={handleGeneratePDF} disabled={isProcessing || !!importing || !pages.length}>
              {isProcessing ? <Loader2 aria-hidden className="size-5 animate-spin" /> : <FileText aria-hidden className="size-5" />}
              {isProcessing
                ? progress && progress.total > 1
                  ? `Adding image ${Math.min(progress.done + 1, progress.total)} of ${progress.total}…`
                  : "Creating PDF…"
                : `Create PDF from ${pages.length} image${pages.length === 1 ? "" : "s"}`}
            </Button>
            <div className="flex items-center gap-2 sm:ml-auto">
              {onCancel && (
                <Button variant="quiet" onClick={onCancel} disabled={isProcessing}>
                  Cancel
                </Button>
              )}
              <ConfirmAction
                label="Clear all"
                confirmLabel={`Remove ${pages.length} image${pages.length === 1 ? "" : "s"}`}
                question="Your list of images will be cleared."
                onConfirm={startOver}
              />
            </div>
          </div>
        </div>
      )}
    </Folder>
  );
};

export default PdfConverter;
