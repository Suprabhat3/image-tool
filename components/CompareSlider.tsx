"use client";

import React, { useCallback, useRef, useState } from "react";
import { ChevronsLeftRight } from "lucide-react";
import { cn } from "@/lib/cn";

interface CompareSliderProps {
  beforeUrl: string;
  afterUrl: string;
  /** Left side, revealed by dragging the handle right. */
  beforeLabel?: string;
  /** Right side. */
  afterLabel?: string;
  className?: string;
}

const clamp = (v: number) => Math.min(100, Math.max(0, v));

/**
 * Before/after comparison.
 *
 * Touch: the frame is `touch-action: pan-y`, so a vertical swipe still scrolls
 * the page on phones. A horizontal swipe on the image moves the divider once it
 * clearly goes sideways (a tap never jumps it). The handle itself is
 * `touch-action: none` and drags immediately. Mouse drags anywhere at once.
 *
 * Keyboard: the handle is a real slider (Arrow keys 1%, Shift+Arrow and
 * PageUp/PageDown 10%, Home/End).
 */
export default function CompareSlider({
  beforeUrl,
  afterUrl,
  beforeLabel = "Original",
  afterLabel = "Result",
  className,
}: CompareSliderProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState(50);
  const [ratio, setRatio] = useState<number | null>(null);
  const gesture = useRef<{ id: number; x: number; y: number; active: boolean } | null>(null);

  const moveTo = useCallback((clientX: number) => {
    const frame = frameRef.current;
    if (!frame) return;
    const rect = frame.getBoundingClientRect();
    if (rect.width === 0) return;
    setPosition(clamp(((clientX - rect.left) / rect.width) * 100));
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const onHandle = (e.target as HTMLElement).closest("[data-handle]") !== null;
    const active = e.pointerType === "mouse" || onHandle;
    gesture.current = { id: e.pointerId, x: e.clientX, y: e.clientY, active };
    if (active) {
      e.currentTarget.setPointerCapture(e.pointerId);
      moveTo(e.clientX);
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    if (!g.active) {
      const dx = Math.abs(e.clientX - g.x);
      const dy = Math.abs(e.clientY - g.y);
      // Wait until the finger clearly goes sideways; vertical swipes scroll the page.
      if (dx < 8 || dx < dy) return;
      g.active = true;
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    moveTo(e.clientX);
  };

  const endGesture = (e: React.PointerEvent<HTMLDivElement>) => {
    if (gesture.current?.id === e.pointerId) gesture.current = null;
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const big = 10;
    const step = e.shiftKey ? big : 1;
    let next: number | null = null;
    switch (e.key) {
      case "ArrowLeft":
      case "ArrowDown":
        next = position - step;
        break;
      case "ArrowRight":
      case "ArrowUp":
        next = position + step;
        break;
      case "PageDown":
        next = position - big;
        break;
      case "PageUp":
        next = position + big;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = 100;
        break;
    }
    if (next !== null) {
      e.preventDefault();
      setPosition(clamp(Math.round(next)));
    }
  };

  const shown = Math.round(position);

  return (
    <div
      ref={frameRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      style={{ aspectRatio: ratio ? String(ratio) : "4 / 3" }}
      className={cn(
        "relative mx-auto max-h-[70svh] w-full max-w-full touch-pan-y select-none overflow-hidden rounded-md border border-rule bg-paper",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={afterUrl}
        alt={afterLabel}
        draggable={false}
        onLoad={(e) => {
          const img = e.currentTarget;
          if (img.naturalWidth && img.naturalHeight) setRatio(img.naturalWidth / img.naturalHeight);
        }}
        className="pointer-events-none absolute inset-0 size-full object-contain"
      />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={beforeUrl}
          alt={beforeLabel}
          draggable={false}
          className="pointer-events-none absolute inset-0 size-full bg-paper object-contain"
        />
      </div>

      {/* Divider + handle */}
      <div
        className="pointer-events-none absolute inset-y-0 z-10 w-0.5 -translate-x-1/2 bg-ink"
        style={{ left: `${position}%` }}
      >
        <div
          data-handle
          role="slider"
          tabIndex={0}
          aria-label={`Compare ${beforeLabel.toLowerCase()} and ${afterLabel.toLowerCase()}`}
          aria-orientation="horizontal"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={shown}
          aria-valuetext={`Showing ${shown}% ${beforeLabel.toLowerCase()}`}
          onKeyDown={onKeyDown}
          className="pointer-events-auto absolute top-1/2 left-1/2 grid size-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-full border-2 border-white bg-ink text-white shadow-paper"
        >
          <ChevronsLeftRight aria-hidden className="size-5" />
        </div>
      </div>

      <span className="pointer-events-none absolute top-2 left-2 z-20 rounded-sm bg-ink/85 px-2 py-1 font-type text-xs leading-none font-bold uppercase tracking-wide text-white">
        {beforeLabel}
      </span>
      <span className="pointer-events-none absolute top-2 right-2 z-20 rounded-sm bg-image px-2 py-1 font-type text-xs leading-none font-bold uppercase tracking-wide text-white">
        {afterLabel}
      </span>
    </div>
  );
}
