"use client";

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { CSS_PX_PER_MM, pageContentBox, paginateLayout } from "@/utils/htmlToPdf";
import { DOC_CLASS, DOC_PREVIEW_CSS } from "@/utils/markdownStyles";
import type { PDFOptions } from "@/utils/pdfProcessor";

/** Space between sheets, in page pixels (before scaling). */
const GAP = 28;

/**
 * A live preview of the PDF, page by page.
 *
 * The content is laid out once, exactly as the PDF engine lays it out (the
 * page's text-area width and the same document stylesheet). It is then split
 * with the same page-break planner the PDF uses, and each page is shown on
 * its own white sheet with real margins. What you see is what downloads.
 *
 * Everything lives in a shadow root, so a person's own <style> rules can't
 * restyle the site, and the site's styles can't reach the document.
 */
export function DocPreview({
  html,
  css,
  options,
  label = "Preview",
  onPageCount,
  className,
}: {
  /** Safe HTML (scripts already removed). */
  html: string;
  /** Document stylesheet, e.g. MARKDOWN_DOC_CSS. */
  css: string;
  options: PDFOptions;
  label?: string;
  onPageCount?: (pages: number) => void;
  className?: string;
}) {
  const box = pageContentBox(options);
  const pageW = box.pageWidthMm * CSS_PX_PER_MM;
  const pageH = box.pageHeightMm * CSS_PX_PER_MM;
  const marginPx = box.marginMm * CSS_PX_PER_MM;

  const frameRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const parts = useRef<{ style: HTMLStyleElement; measure: HTMLDivElement; pages: HTMLDivElement } | null>(null);
  const [frameW, setFrameW] = useState(0);
  const [pageCount, setPageCount] = useState(1);

  // Build the shadow root once.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || parts.current) return;
    const shadow = host.shadowRoot ?? host.attachShadow({ mode: "open" });
    shadow.replaceChildren();
    const style = document.createElement("style");
    // Hidden copy used only to measure the layout and plan page breaks.
    const measure = document.createElement("div");
    measure.className = DOC_CLASS;
    measure.setAttribute("aria-hidden", "true");
    const pages = document.createElement("div");
    shadow.append(style, measure, pages);
    // Links and forms in the preview must not navigate away from the tool.
    const block = (e: Event) => {
      const target = e.target as Element | null;
      if (e.type === "submit" || target?.closest?.("a")) e.preventDefault();
    };
    shadow.addEventListener("click", block);
    shadow.addEventListener("submit", block);
    parts.current = { style, measure, pages };
  }, []);

  /** Lay out, split into pages, and draw each page on its own sheet. */
  const paginate = useCallback(() => {
    const p = parts.current;
    if (!p) return;
    const { measure, pages } = p;
    const spans = paginateLayout(measure, box.contentHeightPx);

    const sheets: HTMLElement[] = spans.map(([top, bottom], i) => {
      const sheet = document.createElement("div");
      Object.assign(sheet.style, {
        position: "relative",
        boxSizing: "border-box",
        width: `${pageW}px`,
        height: `${pageH}px`,
        padding: `${marginPx}px`,
        marginBottom: i < spans.length - 1 ? `${GAP}px` : "0",
        background: "#ffffff",
        boxShadow: "0 1px 2px rgba(29,28,26,.12), 0 6px 18px rgba(29,28,26,.10)",
        overflow: "hidden",
      });
      const clip = document.createElement("div");
      Object.assign(clip.style, {
        width: `${box.contentWidthPx}px`,
        height: `${Math.max(0, bottom - top)}px`,
        overflow: "hidden",
      });
      const doc = measure.cloneNode(true) as HTMLDivElement;
      doc.removeAttribute("aria-hidden");
      Object.assign(doc.style, { position: "relative", visibility: "visible", left: "0", top: "0", marginTop: `${-top}px` });
      clip.append(doc);
      sheet.append(clip);
      if (spans.length > 1) {
        const num = document.createElement("div");
        num.textContent = `${i + 1} / ${spans.length}`;
        num.setAttribute("aria-hidden", "true");
        Object.assign(num.style, {
          position: "absolute",
          right: "0",
          left: "0",
          bottom: `${Math.max(8, marginPx / 2 - 8)}px`,
          textAlign: "center",
          font: "600 11px/1 system-ui, sans-serif",
          color: "#9aa1ab",
        });
        sheet.append(num);
      }
      return sheet;
    });
    pages.replaceChildren(...sheets);
    setPageCount((prev) => (prev === spans.length ? prev : spans.length));
  }, [box.contentHeightPx, box.contentWidthPx, marginPx, pageH, pageW]);

  useLayoutEffect(() => {
    if (parts.current) parts.current.style.textContent = css + DOC_PREVIEW_CSS;
  }, [css]);

  // Same box the PDF engine forces on its render container.
  useLayoutEffect(() => {
    const p = parts.current;
    if (!p) return;
    p.measure.innerHTML = html;
    Object.assign(p.measure.style, {
      position: "absolute",
      left: "0",
      top: "0",
      visibility: "hidden",
      width: `${box.contentWidthPx}px`,
      padding: "0",
      margin: "0",
      display: "flow-root",
      boxSizing: "border-box",
    });
    paginate();
  }, [html, css, box.contentWidthPx, paginate]);

  // Re-split when pictures finish loading or web fonts arrive.
  useEffect(() => {
    const p = parts.current;
    if (!p) return;
    let frame = 0;
    const again = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(paginate);
    };
    const ro = new ResizeObserver(again);
    ro.observe(p.measure);
    void document.fonts?.ready.then(again);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
    };
  }, [paginate]);

  useEffect(() => {
    onPageCount?.(pageCount);
  }, [pageCount, onPageCount]);

  // Fit the sheets to the column.
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    const ro = new ResizeObserver(([entry]) => setFrameW(entry.contentRect.width));
    ro.observe(frame);
    return () => ro.disconnect();
  }, []);

  const scale = frameW > 0 ? Math.min(1, frameW / pageW) : 0;
  const stackH = pageCount * pageH + (pageCount - 1) * GAP;

  return (
    <div ref={frameRef} role="region" aria-label={label} className={cn("w-full", className)}>
      <div className="relative" style={{ height: scale ? stackH * scale : pageH * 0.5 }}>
        <div
          ref={hostRef}
          style={{
            // Inherit nothing from the site, exactly like the PDF renderer.
            all: "initial",
            display: "block",
            position: "absolute",
            top: 0,
            left: Math.max(0, (frameW - pageW * scale) / 2),
            width: pageW,
            transform: `scale(${scale || 0.0001})`,
            transformOrigin: "top left",
            visibility: scale ? "visible" : "hidden",
          }}
        />
      </div>
    </div>
  );
}
