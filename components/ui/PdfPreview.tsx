"use client";

import React, { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { renderPdfThumbnails } from "@/utils/pdfThumbnails";
import { cn } from "@/lib/cn";

/**
 * Page thumbnails rendered with pdf.js on this device.
 * Replaces <iframe> PDF previews, which stay blank on Android Chrome and
 * many mobile browsers.
 */
export default function PdfPreview({
  file,
  maxPages = 24,
  className,
  label = "Preview",
  strip = false,
}: {
  file: File | Blob | null;
  maxPages?: number;
  className?: string;
  label?: string;
  /** On phones, show pages as one sideways-scrolling row instead of a tall grid. */
  strip?: boolean;
}) {
  const [thumbs, setThumbs] = useState<string[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">("idle");

  useEffect(() => {
    if (!file) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- resetting derived render state for an external resource
      setThumbs([]);
      setState("idle");
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setState("loading");
    const asFile = file instanceof File ? file : new File([file], "preview.pdf", { type: "application/pdf" });
    renderPdfThumbnails(asFile, maxPages, 220, { signal })
      .then((t) => {
        if (signal.aborted) return;
        setThumbs(t);
        setState("ready");
      })
      .catch(() => !signal.aborted && setState("error"));
    return () => controller.abort();
  }, [file, maxPages]);

  return (
    <figure className={cn("rounded-md border border-rule bg-paper p-3", className)}>
      <figcaption className="mb-3 flex items-baseline justify-between gap-3 text-sm font-bold text-ink">
        <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
        {state === "ready" && (
          <span className="shrink-0 font-type text-xs font-bold text-ink-3 tabular">
            {thumbs.length} page{thumbs.length === 1 ? "" : "s"}
            {thumbs.length >= maxPages ? "+" : ""}
          </span>
        )}
      </figcaption>
      {state === "loading" && (
        <div className="flex h-40 items-center justify-center gap-2 text-sm text-ink-3" role="status">
          <Loader2 aria-hidden className="size-5 animate-spin" /> Drawing pages…
        </div>
      )}
      {state === "error" && (
        <p className="py-8 text-center text-sm text-ink-3">Preview isn’t available for this file, but you can still download it.</p>
      )}
      {state === "ready" && (
        <ol
          className={cn(
            "gap-3 sm:grid sm:max-h-[28rem] sm:grid-cols-4 sm:overflow-y-auto",
            strip ? "flex overflow-x-auto pb-1" : "grid max-h-[28rem] grid-cols-3 overflow-y-auto",
          )}
        >
          {thumbs.map((src, i) => (
            <li key={i} className={cn("flex flex-col items-center gap-1", strip && "w-20 shrink-0 sm:w-auto")}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt={`Page ${i + 1}`} className="w-full rounded-sm border border-rule bg-white shadow-sm" />
              <span className="font-type text-xs text-ink-3 tabular">{i + 1}</span>
            </li>
          ))}
        </ol>
      )}
    </figure>
  );
}
