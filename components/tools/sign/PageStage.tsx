"use client";

import React, { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { openPdfPageView, type PdfPageView } from "@/utils/pdfPageView";
import { boxHeight, clampBox, type Box, type PageSize } from "@/utils/signPdf";

export interface StageItem extends Box {
  id: string;
  /** What it is, for screen readers, e.g. "Signature" or "Text: 5 May 2026". */
  name: string;
  png: string;
  aspect: number;
}

const NUDGE = 0.01;

/**
 * One large page with the marks placed on it. Drag to move, drag the corner to
 * resize. Arrow keys, + and −, and Delete do the same from the keyboard.
 */
export default function PageStage({
  file,
  page,
  size,
  items,
  selected,
  onSelect,
  onChange,
  onRemove,
  disabled,
}: {
  file: File;
  /** 0-based. */
  page: number;
  size: PageSize;
  items: StageItem[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  onChange: (id: string, box: Box) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
}) {
  const [view, setView] = useState<PdfPageView | null>(null);
  const [drawn, setDrawn] = useState<{ page: number; url: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [announce, setAnnounce] = useState("");
  const stageRef = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "move" | "size"; x: number; y: number; box: Box } | null>(null);

  useEffect(() => {
    let closed = false;
    let opened: PdfPageView | null = null;
    openPdfPageView(file)
      .then((v) => {
        if (closed) return v.close();
        opened = v;
        setView(v);
      })
      .catch(() => !closed && setFailed(true));
    return () => {
      closed = true;
      opened?.close();
    };
  }, [file]);

  useEffect(() => {
    if (!view) return;
    const controller = new AbortController();
    let url = "";
    view
      .draw(page, 1300, controller.signal)
      .then((u) => {
        url = u;
        if (controller.signal.aborted) return URL.revokeObjectURL(u);
        setFailed(false);
        setDrawn({ page, url: u });
      })
      .catch(() => !controller.signal.aborted && setFailed(true));
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [view, page]);

  const begin = (e: React.PointerEvent<HTMLElement>, item: StageItem, mode: "move" | "size") => {
    if (e.button !== 0 || disabled) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { mode, x: e.clientX, y: e.clientY, box: { x: item.x, y: item.y, w: item.w } };
    onSelect(item.id);
  };

  const move = (e: React.PointerEvent<HTMLElement>, item: StageItem) => {
    const from = drag.current;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!from || !rect || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
    const dx = (e.clientX - from.x) / rect.width;
    const dy = (e.clientY - from.y) / rect.height;
    if (from.mode === "move") {
      onChange(item.id, clampBox({ ...from.box, x: from.box.x + dx, y: from.box.y + dy }, item.aspect, size));
    } else {
      // Grow only as far as the page edges, keeping the top-left corner where it is.
      const room = Math.min(1 - from.box.x, ((1 - from.box.y) * size.height * item.aspect) / size.width);
      onChange(item.id, clampBox({ ...from.box, w: Math.min(room, from.box.w + dx) }, item.aspect, size));
    }
  };

  const keys = (e: React.KeyboardEvent, item: StageItem) => {
    if (disabled || e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? NUDGE * 5 : NUDGE;
    const box: Box = { x: item.x, y: item.y, w: item.w };
    let said = "";
    if (e.key === "ArrowLeft") [box.x, said] = [box.x - step, "moved left"];
    else if (e.key === "ArrowRight") [box.x, said] = [box.x + step, "moved right"];
    else if (e.key === "ArrowUp") [box.y, said] = [box.y - step, "moved up"];
    else if (e.key === "ArrowDown") [box.y, said] = [box.y + step, "moved down"];
    else if (e.key === "+" || e.key === "=") [box.w, said] = [box.w + 0.02, "larger"];
    else if (e.key === "-") [box.w, said] = [box.w - 0.02, "smaller"];
    else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      onRemove(item.id);
      setAnnounce(`${item.name} removed`);
      return;
    } else return;
    e.preventDefault();
    onChange(item.id, clampBox(box, item.aspect, size));
    setAnnounce(`${item.name} ${said}`);
  };

  const ready = drawn?.page === page;

  return (
    <div className="rounded-md border border-rule bg-paper p-2 sm:p-4">
      <div
        ref={stageRef}
        data-testid="sign-stage"
        className="relative mx-auto w-full overflow-hidden border border-rule bg-white shadow-paper"
        style={{
          aspectRatio: `${size.width} / ${size.height}`,
          // Keep a whole portrait page close to one screen tall.
          maxWidth: `min(100%, calc(85vh * ${size.width / size.height}))`,
        }}
        onPointerDown={() => onSelect(null)}
      >
        {ready && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={drawn.url} alt={`Page ${page + 1}`} draggable={false} className="absolute inset-0 size-full select-none" />
        )}
        {!ready && !failed && (
          <p role="status" className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-ink-3">
            <Loader2 aria-hidden className="size-5 animate-spin" /> Drawing page {page + 1}…
          </p>
        )}
        {failed && (
          <p role="alert" className="absolute inset-0 flex items-center justify-center p-6 text-center text-sm text-ink-2">
            This page can’t be shown. You can still place your signature, but check the finished PDF before you send it.
          </p>
        )}

        {items.map((item) => {
          const active = item.id === selected;
          return (
            <div
              key={item.id}
              className="absolute"
              style={{
                left: `${item.x * 100}%`,
                top: `${item.y * 100}%`,
                width: `${item.w * 100}%`,
                height: `${boxHeight(item.w, item.aspect, size) * 100}%`,
              }}
            >
              <button
                type="button"
                data-mark={item.id}
                aria-label={`${item.name} on page ${page + 1}. Use arrow keys to move, plus and minus to resize, Delete to remove.`}
                disabled={disabled}
                onPointerDown={(e) => begin(e, item, "move")}
                onPointerMove={(e) => move(e, item)}
                onLostPointerCapture={() => (drag.current = null)}
                onFocus={() => onSelect(item.id)}
                onKeyDown={(e) => keys(e, item)}
                className={cn(
                  // The ::before widens the grab area around small marks for fingers.
                  "absolute inset-0 cursor-grab touch-none select-none before:absolute before:-inset-2 active:cursor-grabbing",
                  active ? "outline-2 outline-pdf" : "outline-1 outline-dashed outline-pdf/50 hover:outline-pdf",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.png} alt="" draggable={false} className="pointer-events-none size-full" />
              </button>
              {active && !disabled && (
                // Pointer-only shortcut; the size slider and + / − keys do the same.
                <span
                  aria-hidden
                  data-testid="resize-handle"
                  onPointerDown={(e) => begin(e, item, "size")}
                  onPointerMove={(e) => move(e, item)}
                  onLostPointerCapture={() => (drag.current = null)}
                  className="absolute -right-2 -bottom-2 size-4 cursor-nwse-resize touch-none rounded-full border-2 border-white bg-pdf shadow before:absolute before:-inset-3"
                />
              )}
            </div>
          );
        })}
      </div>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
}
