"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { usePlatform } from "@/hooks/usePlatform";
import { cn } from "@/lib/cn";
import { renderPdfThumbnails } from "@/utils/pdfThumbnails";

/** Thumbnails beyond this are shown as numbered tiles to spare low-end phones. */
const MAX_THUMBS = 200;

/* ------------------------------------------------------------------ */
/* Page thumbnails: the first dozen fast, then the rest                */
/* ------------------------------------------------------------------ */

export function usePageThumbs(file: File | null, pages: number) {
  const [state, setState] = useState<{ file: File | null; thumbs: string[]; done: boolean }>({
    file: null,
    thumbs: [],
    done: false,
  });
  useEffect(() => {
    if (!file || !pages) return;
    const controller = new AbortController();
    const { signal } = controller;
    renderPdfThumbnails(file, Math.min(pages, MAX_THUMBS), 140, {
      signal,
      early: { count: 12, onReady: (thumbs) => setState({ file, thumbs, done: false }) },
    })
      .then((thumbs) => !signal.aborted && setState({ file, thumbs, done: true }))
      .catch(() => !signal.aborted && setState({ file, thumbs: [], done: true }));
    return () => controller.abort();
  }, [file, pages]);
  return state.file === file ? state : { file, thumbs: [], done: false };
}

/* ------------------------------------------------------------------ */
/* Which pages are picked (0-based). Shift-click picks a run.          */
/* ------------------------------------------------------------------ */

export function usePagePicker() {
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const anchor = useRef<number | null>(null);

  const togglePage = useCallback((index: number, shift: boolean) => {
    const from = anchor.current;
    setPicked((prev) => {
      const next = new Set(prev);
      if (shift && from !== null) {
        const [a, b] = from < index ? [from, index] : [index, from];
        const select = !prev.has(index);
        for (let i = a; i <= b; i++) {
          if (select) next.add(i);
          else next.delete(i);
        }
      } else if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
    anchor.current = index;
  }, []);

  /** Replace the whole selection, which also forgets where a run would start. */
  const replace = useCallback((pages: Set<number>) => {
    anchor.current = null;
    setPicked(pages);
  }, []);

  return { picked, setPicked: replace, togglePage };
}

/* ------------------------------------------------------------------ */
/* Page grid                                                           */
/* ------------------------------------------------------------------ */

const NO_RANGES = new Map<number, number>();

export function PageGrid({
  count,
  thumbs,
  thumbsDone,
  mode,
  picked,
  rangeOf = NO_RANGES,
  onToggle,
  onSelectAll,
  onClear,
}: {
  count: number;
  thumbs: string[];
  thumbsDone: boolean;
  /** pick: pages are buttons. ranges: shows the file each page goes to. each: all pages, for looking at. */
  mode: "each" | "pick" | "ranges";
  picked: Set<number>;
  rangeOf?: Map<number, number>;
  onToggle: (index: number, shift: boolean) => void;
  onSelectAll: () => void;
  onClear: () => void;
}) {
  const pick = mode === "pick";
  const { isTouch } = usePlatform();
  return (
    <section aria-labelledby="split-pages-heading">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="split-pages-heading" className="text-base font-extrabold text-ink [font-stretch:110%]">
          {pick ? (
            <>
              Pages{" "}
              <span className="font-type text-sm font-bold text-ink-3 tabular">
                · {picked.size} of {count} picked
              </span>
            </>
          ) : (
            <>
              Pages <span className="font-type text-sm font-bold text-ink-3 tabular">· {count}</span>
            </>
          )}
        </h2>
        {pick && (
          <div className="flex gap-1">
            <Button variant="quiet" size="sm" onClick={onSelectAll} disabled={picked.size === count}>
              Pick all
            </Button>
            <Button variant="quiet" size="sm" onClick={onClear} disabled={picked.size === 0}>
              Clear
            </Button>
          </div>
        )}
      </div>
      {pick && (
        <p className="mb-3 text-sm text-ink-3">
          {isTouch ? "Tap pages to pick them." : "Click pages to pick them. Shift-click picks a run of pages."}
        </p>
      )}
      {!thumbsDone && (
        <p role="status" className="mb-3 flex items-center gap-2 text-sm text-ink-3">
          <Loader2 aria-hidden className="size-4 animate-spin" /> Drawing pages…
        </p>
      )}
      <ol
        aria-label={pick ? "Pages: pick the ones to keep" : "Pages"}
        className="grid max-h-[34rem] grid-cols-3 gap-3 overflow-y-auto rounded-md border border-rule bg-paper p-3 sm:grid-cols-5 lg:grid-cols-7"
      >
        {Array.from({ length: count }, (_, i) => {
          const selected = pick ? picked.has(i) : mode === "ranges" ? rangeOf.has(i) : true;
          const thumb = thumbs[i];
          const face = (
            <>
              <span className="relative grid aspect-[3/4] w-full place-items-center overflow-hidden rounded-sm border border-rule bg-white">
                {thumb ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb} alt="" className="max-h-full max-w-full object-contain" />
                ) : (
                  <span className="font-type text-lg font-bold text-ink-3 tabular">{i + 1}</span>
                )}
                {pick && (
                  <span
                    aria-hidden
                    className={cn(
                      "absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-sm border-2",
                      selected ? "border-pdf bg-pdf text-white" : "border-rule-strong bg-white/90",
                    )}
                  >
                    {selected && <Check className="size-4" strokeWidth={3} />}
                  </span>
                )}
                {mode === "ranges" && rangeOf.has(i) && (
                  <span className="absolute bottom-1 left-1 rounded-sm bg-pdf px-1.5 py-0.5 font-type text-xs font-bold text-white tabular">
                    File {rangeOf.get(i)! + 1}
                  </span>
                )}
              </span>
              <span className={cn("font-type text-sm tabular", selected && pick ? "font-bold text-ink" : "text-ink-3")}>
                {i + 1}
              </span>
            </>
          );
          return (
            <li key={i}>
              {pick ? (
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-label={`Page ${i + 1}`}
                  onClick={(e) => onToggle(i, e.shiftKey)}
                  className={cn(
                    "flex w-full flex-col items-center gap-1 rounded-md border-2 p-1.5 transition-colors",
                    selected ? "border-pdf bg-pdf-tint" : "border-transparent hover:border-rule-strong",
                  )}
                >
                  {face}
                </button>
              ) : (
                <div
                  className={cn(
                    "flex flex-col items-center gap-1 rounded-md border-2 p-1.5",
                    mode === "ranges" && selected ? "border-pdf bg-pdf-tint" : "border-transparent",
                    mode === "ranges" && !selected && "opacity-60",
                  )}
                >
                  {face}
                </div>
              )}
            </li>
          );
        })}
      </ol>
      {count > MAX_THUMBS && thumbsDone && (
        <p className="mt-2 text-sm text-ink-3">
          Pages after {MAX_THUMBS} show as numbers to keep this device responsive. They work the same.
        </p>
      )}
    </section>
  );
}
