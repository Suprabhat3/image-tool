"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { FolderOpen, Loader2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { usePlatform } from "@/hooks/usePlatform";
import { toast } from "@/components/Toaster";
import {
  acceptAttribute,
  describeKinds,
  fileMatches,
  isHeic,
  normalizeImageFile,
  type AcceptKind,
} from "@/utils/files";

export interface FileDropProps {
  /** What this tool accepts. */
  accept: AcceptKind[];
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  /** Heading inside the drop area, e.g. "Drop your PDFs here". Device-aware default if omitted. */
  title?: string;
  /** Line under the heading, e.g. "Add two or more to merge them". */
  hint?: string;
  /** Button label. Defaults to "Choose file(s)". */
  buttonLabel?: string;
  /** Listen for pasted images/files anywhere on the page. */
  allowPaste?: boolean;
  /** Warn (not block) above this size per file, in MB. */
  largeFileMB?: number;
  /** Compact variant for "add more" rows inside a tool. */
  compact?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * The single drop area every tool uses.
 * - The whole area is one real button: click, tap, Enter or Space opens the picker.
 * - Wrong file types are explained, never silently ignored.
 * - iPhone HEIC photos are converted to JPEG before the tool sees them.
 * - Copy follows the device: "tap" and no drag hints on phones, ⌘ vs Ctrl for paste.
 */
export default function FileDrop({
  accept,
  multiple = false,
  onFiles,
  title,
  hint,
  buttonLabel,
  allowPaste = false,
  largeFileMB = 50,
  compact = false,
  disabled = false,
  className,
}: FileDropProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragDepth, setDragDepth] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { isTouch, modKey, ready } = usePlatform();
  const errorId = useId();
  const hintId = useId();
  const wantsImages = accept.includes("image") || accept.includes("any");

  const intake = useCallback(
    async (incoming: File[]) => {
      if (disabled || incoming.length === 0) return;
      const list = multiple ? incoming : incoming.slice(0, 1);
      const accepted = list.filter((f) => accept.some((k) => fileMatches(f, k)));
      const rejected = list.filter((f) => !accepted.includes(f));

      if (rejected.length) {
        const names = rejected.slice(0, 2).map((f) => `“${f.name}”`).join(", ");
        const more = rejected.length > 2 ? ` and ${rejected.length - 2} more` : "";
        const msg = `${names}${more} can’t be used here. This tool takes ${describeKinds(accept)}.`;
        setError(msg);
        if (accepted.length) toast(msg, "info");
      } else {
        setError(null);
      }
      if (!accepted.length) return;

      let ready = accepted;
      if (wantsImages && accepted.some(isHeic)) {
        setBusy(true);
        try {
          ready = await Promise.all(accepted.map(normalizeImageFile));
        } catch {
          setError("We couldn’t read that iPhone photo (HEIC). Try exporting it as JPG first.");
          setBusy(false);
          return;
        }
        setBusy(false);
      }

      const large = ready.filter((f) => f.size > largeFileMB * 1024 * 1024);
      if (large.length) {
        toast(
          `${large.length === 1 ? `“${large[0].name}” is` : `${large.length} files are`} over ${largeFileMB} MB. Large files can be slow, or fail if this device runs low on memory.`,
          "info",
        );
      }
      onFiles(ready);
    },
    [accept, disabled, largeFileMB, multiple, onFiles, wantsImages],
  );

  useEffect(() => {
    if (!allowPaste || disabled) return;
    const handlePaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const files = Array.from(e.clipboardData?.files ?? []);
      if (files.length) {
        e.preventDefault();
        intake(files);
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [allowPaste, disabled, intake]);

  const isDragging = dragDepth > 0;
  const plural = multiple ? "files" : "file";
  const verb = ready && isTouch ? "Tap" : "Click";
  const heading =
    title ?? (ready && isTouch ? `Choose ${multiple ? "your files" : "a file"}` : `Drop your ${plural} here`);
  const label = buttonLabel ?? (multiple ? "Choose files" : "Choose a file");

  return (
    <div className={className}>
      <div
        onDragEnter={(e) => {
          e.preventDefault();
          setDragDepth((d) => d + 1);
        }}
        onDragOver={(e) => e.preventDefault()}
        onDragLeave={(e) => {
          e.preventDefault();
          setDragDepth((d) => Math.max(0, d - 1));
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragDepth(0);
          intake(Array.from(e.dataTransfer.files ?? []));
        }}
        className={cn(
          "group relative rounded-md border-2 border-dashed transition-colors duration-150",
          isDragging ? "border-ink bg-marker-tint" : "border-rule-strong bg-paper/60 hover:border-ink/60",
          error && !isDragging && "border-stamp/60",
          disabled && "opacity-50",
        )}
      >
        <button
          type="button"
          disabled={disabled || busy}
          onClick={() => inputRef.current?.click()}
          aria-describedby={`${hintId}${error ? ` ${errorId}` : ""}`}
          className={cn(
            "flex w-full flex-col items-center justify-center text-center rounded-md cursor-pointer",
            compact ? "gap-2 px-4 py-5 sm:flex-row sm:gap-4" : "gap-4 px-5 py-10 sm:py-14",
          )}
        >
          {busy ? (
            <Loader2 aria-hidden className="size-9 animate-spin text-ink-2" />
          ) : (
            <FolderOpen aria-hidden strokeWidth={1.6} className={cn("text-ink-2", compact ? "size-7" : "size-11")} />
          )}
          <span className={cn("flex flex-col", compact ? "items-center sm:items-start" : "items-center gap-1")}>
            <span className={cn("font-bold text-ink", compact ? "text-base" : "text-xl sm:text-2xl")}>
              {busy ? "Preparing your photo…" : isDragging ? "Let go to add" : heading}
            </span>
            <span id={hintId} className="text-sm text-ink-3">
              {hint ?? `${describeKinds(accept).replace(/^./, (c) => c.toUpperCase())}`}
            </span>
          </span>
          <span
            className={cn(
              "inline-flex items-center justify-center rounded-md bg-ink font-semibold text-white shadow-[0_1px_0_rgb(0_0_0/0.4)] transition-colors group-hover:bg-ink-2",
              compact ? "h-10 px-4 text-sm sm:ml-auto" : "h-12 px-6 text-base",
            )}
          >
            {label}
          </span>
          {!compact && ready && (
            <span className="text-xs text-ink-3">
              {isTouch
                ? "Stays on your phone. Nothing is uploaded."
                : `${verb} anywhere here, drag ${plural} in${allowPaste ? `, or paste with ${modKey} V` : ""}. Nothing is uploaded.`}
            </span>
          )}
        </button>
        <input
          ref={inputRef}
          type="file"
          className="sr-only"
          tabIndex={-1}
          aria-hidden="true"
          accept={acceptAttribute(accept)}
          multiple={multiple}
          onChange={(e) => {
            intake(Array.from(e.target.files ?? []));
            e.target.value = "";
          }}
        />
      </div>
      {error && (
        <p id={errorId} role="alert" className="mt-2 flex items-start gap-2 text-sm font-medium text-stamp">
          {error}
        </p>
      )}
    </div>
  );
}
