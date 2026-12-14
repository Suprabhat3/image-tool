"use client";

import React, { useEffect, useState } from "react";
import { Download, SlidersHorizontal } from "lucide-react";
import CompareSlider from "@/components/CompareSlider";
import ResultCard from "@/components/ui/ResultCard";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ConfirmAction } from "@/components/ui/Feedback";
import { formatBytes } from "@/utils/files";

interface BeforeAfterPreviewProps {
  original: File;
  processed: File;
  /** File name used for the download, e.g. "holiday-compressed.jpg". */
  downloadName?: string;
  /** Back to the Adjust step with every setting kept. */
  onAdjust?: () => void;
  /** Discard the image and start again (asks first). */
  onStartOver: () => void;
  /** Called once the visitor has downloaded the result. */
  onDownloaded?: () => void;
  /** Extra notes shown above the comparison (e.g. a size limit that couldn't be met). */
  note?: React.ReactNode;
  title?: string;
  className?: string;
  /** Drop the card chrome when shown inside a Folder. */
  bare?: boolean;
}

/**
 * An object URL for a file, revoked when the file changes or the view closes.
 * Shared by the image tools (FormatConverter, PdfConverter, ScanToPdf).
 */
export function useObjectUrl(file: File | Blob | null | undefined) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!file) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing with an external resource (blob URL)
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return url;
}

export function formatLabel(type: string): string {
  if (type === "image/jpeg") return "JPG";
  if (type === "image/png") return "PNG";
  if (type === "image/webp") return "WebP";
  return (type.split("/")[1] || "image").toUpperCase();
}

/**
 * The image editor's last step: stamped result card with before/after sizes,
 * a compare slider, and a download named after format and size.
 */
export default function BeforeAfterPreview({
  original,
  processed,
  downloadName,
  onAdjust,
  onStartOver,
  onDownloaded,
  note,
  title = "Your image is ready",
  className,
  bare = false,
}: BeforeAfterPreviewProps) {
  const originalUrl = useObjectUrl(original);
  const processedUrl = useObjectUrl(processed);

  const grew = processed.size > original.size;
  const summary = grew
    ? `The new file is ${formatBytes(processed.size - original.size)} larger than the original. Your other changes (size, crop or format) are applied.`
    : undefined;

  return (
    <ResultCard
      className={className}
      bare={bare}
      title={title}
      before={original.size}
      after={processed.size}
      summary={summary}
      primary={
        processedUrl ? (
          <ButtonLink
            href={processedUrl}
            download={downloadName ?? processed.name}
            size="lg"
            onClick={onDownloaded}
          >
            <Download aria-hidden className="size-5" />
            Download {formatLabel(processed.type)} · {formatBytes(processed.size)}
          </ButtonLink>
        ) : (
          <Button size="lg" disabled>
            Preparing download…
          </Button>
        )
      }
      secondary={
        <>
          {onAdjust && (
            <Button variant="secondary" onClick={onAdjust}>
              <SlidersHorizontal aria-hidden className="size-4" />
              Adjust settings
            </Button>
          )}
          <ConfirmAction
            label="Start over"
            confirmLabel="Discard this image"
            question="Your image and settings will be cleared."
            onConfirm={onStartOver}
          />
        </>
      }
    >
      <div className="space-y-4">
        {note}
        {originalUrl && processedUrl && (
          <CompareSlider beforeUrl={originalUrl} afterUrl={processedUrl} beforeLabel="Original" afterLabel="Result" />
        )}
        <p className="text-sm text-ink-3">
          Drag the handle to compare the original with the result.
        </p>
      </div>
    </ResultCard>
  );
}
