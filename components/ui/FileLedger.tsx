"use client";

import React, { useState } from "react";
import { ArrowDown, ArrowUp, GripVertical, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatBytes } from "@/utils/files";

export interface LedgerItem {
  id: string;
  name: string;
  size?: number;
  /** Optional thumbnail (object/data URL). */
  thumb?: string;
  /** Right-hand status column, updated in place (e.g. "Ready", "412 KB", "Failed"). */
  status?: React.ReactNode;
  statusTone?: "neutral" | "done" | "error";
  /** A button for this file, such as its download. */
  action?: React.ReactNode;
}

/**
 * The file register: a ruled ledger where each row is one file.
 * Columns never move; only their contents change. Reorder works by buttons
 * (keyboard and touch) and, on desktop, by dragging. Remove sits apart.
 *
 * On phones the name gets the row to itself and wraps, with the status beside
 * the size and any buttons underneath, so long names stay readable.
 */
export default function FileLedger({
  items,
  onReorder,
  onRemove,
  numbered = false,
  caption,
  className,
}: {
  items: LedgerItem[];
  onReorder?: (from: number, to: number) => void;
  onRemove?: (index: number) => void;
  /** Show page/order numbers (merge order, PDF page order). */
  numbered?: boolean;
  /** Accessible caption, e.g. "Files to merge, in order". */
  caption: string;
  className?: string;
}) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [announce, setAnnounce] = useState("");

  const move = (from: number, to: number) => {
    if (!onReorder || to < 0 || to >= items.length) return;
    onReorder(from, to);
    setAnnounce(`${items[from].name} moved to position ${to + 1} of ${items.length}.`);
  };

  return (
    <div className={className}>
      <ol aria-label={caption} className="divide-y divide-rule border-y border-rule">
        {items.map((item, i) => (
          <li
            key={item.id}
            draggable={!!onReorder}
            onDragStart={(e) => {
              setDragIndex(i);
              e.dataTransfer.effectAllowed = "move";
            }}
            onDragEnd={() => setDragIndex(null)}
            onDragOver={(e) => {
              if (dragIndex === null) return;
              e.preventDefault();
              if (dragIndex !== i) {
                onReorder?.(dragIndex, i);
                setDragIndex(i);
              }
            }}
            className={cn(
              "flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5 sm:flex-nowrap sm:pr-1",
              dragIndex === i && "bg-marker-tint",
            )}
          >
            {onReorder && (
              <GripVertical aria-hidden className="hidden size-4 shrink-0 cursor-grab text-ink-3 sm:block" />
            )}
            {numbered && (
              <span className="w-5 shrink-0 text-right font-type text-sm font-bold text-ink-3 tabular sm:w-6">{i + 1}</span>
            )}
            {item.thumb && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.thumb} alt="" className="size-11 shrink-0 rounded-sm border border-rule object-cover bg-paper" />
            )}
            <div className="grid min-w-0 flex-1 grid-cols-[auto_minmax(0,1fr)] items-baseline gap-x-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <p
                className="col-span-2 line-clamp-4 font-type text-sm leading-snug font-bold text-ink [overflow-wrap:anywhere] sm:col-span-1 sm:line-clamp-1"
                title={item.name}
              >
                {item.name}
              </p>
              {item.size !== undefined && (
                <p className="col-start-1 text-xs text-ink-3 tabular">{formatBytes(item.size)}</p>
              )}
              {item.status !== undefined && (
                <span
                  className={cn(
                    "text-xs font-semibold tabular sm:col-start-2 sm:row-span-2 sm:row-start-1 sm:self-center sm:text-sm",
                    item.statusTone === "done" && "text-image",
                    item.statusTone === "error" && "text-stamp",
                    (!item.statusTone || item.statusTone === "neutral") && "text-ink-3",
                  )}
                >
                  {item.status}
                </span>
              )}
            </div>
            {(onReorder || item.action) && (
              // On phones this wraps to a second row, leaving room there for the remove button if there are arrows.
              <div
                className={cn(
                  "order-1 flex items-center justify-end sm:order-none sm:shrink-0 sm:basis-auto",
                  onReorder && onRemove ? "basis-[calc(100%-3.5rem)]" : "basis-full",
                )}
              >
                {item.action}
                {onReorder && (
                  <>
                    <button
                      type="button"
                      onClick={() => move(i, i - 1)}
                      disabled={i === 0}
                      aria-label={`Move ${item.name} up`}
                      className="target grid place-items-center rounded-md text-ink-2 hover:bg-ink/5 disabled:opacity-25"
                    >
                      <ArrowUp aria-hidden className="size-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(i, i + 1)}
                      disabled={i === items.length - 1}
                      aria-label={`Move ${item.name} down`}
                      className="target grid place-items-center rounded-md text-ink-2 hover:bg-ink/5 disabled:opacity-25"
                    >
                      <ArrowDown aria-hidden className="size-4" />
                    </button>
                  </>
                )}
              </div>
            )}
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(i)}
                aria-label={`Remove ${item.name}`}
                className={cn("target grid shrink-0 place-items-center rounded-md border border-transparent text-ink-3 hover:border-stamp/50 hover:text-stamp focus-visible:border-stamp focus-visible:text-stamp sm:ml-2", onReorder && "order-2 sm:order-none")}
              >
                <X aria-hidden className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="sr-only">
        {announce}
      </p>
    </div>
  );
}
