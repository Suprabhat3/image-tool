"use client";

import React, { useEffect, useRef } from "react";
import { Download } from "lucide-react";
import { cn } from "@/lib/cn";
import { Stamp } from "@/components/ui/Stamp";
import { formatBytes, percentSaved } from "@/utils/files";

/**
 * The finished-task card. Every tool ends here: the result is stamped
 * "Done · never left this device", sizes are compared in typewriter figures,
 * and the download is the one primary action.
 *
 * Focus moves to the heading when the card appears so keyboard and screen
 * reader users land on the result.
 */
export default function ResultCard({
  title,
  summary,
  before,
  after,
  primary,
  secondary,
  children,
  className,
  bare = false,
}: {
  /** e.g. "Your image is ready" */
  title: string;
  /** One plain sentence, e.g. "Saved 1.8 MB (72% smaller)." Computed from sizes if omitted. */
  summary?: React.ReactNode;
  /** Original total size in bytes (optional). */
  before?: number;
  /** Result total size in bytes (optional). */
  after?: number;
  /** The download action: a <Button> or <ButtonLink download>. */
  primary: React.ReactNode;
  /** Secondary actions: "Adjust settings", "Start over" (ConfirmAction). */
  secondary?: React.ReactNode;
  /** Optional preview (compare slider, page thumbnails, file list). */
  children?: React.ReactNode;
  className?: string;
  /** Render without its own card chrome, for use inside a Folder (no nested cards). */
  bare?: boolean;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const primaryRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    // Bring the title and the download into view together.
    const header = 80;
    const top = headingRef.current?.getBoundingClientRect().top ?? 0;
    const bottom = primaryRef.current?.getBoundingClientRect().bottom ?? 0;
    if (top < header || bottom > window.innerHeight) sectionRef.current?.scrollIntoView();
  }, []);

  const hasSizes = before !== undefined && after !== undefined;
  const saved = hasSizes ? percentSaved(before!, after!) : 0;
  const autoSummary = hasSizes
    ? saved > 0
      ? `${formatBytes(before! - after!)} lighter, ${saved}% smaller.`
      : "This file was already well optimised, so the size barely changed."
    : undefined;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="result-heading"
      className={cn("relative scroll-mt-20", !bare && "rounded-lg border border-rule bg-card p-5 shadow-paper sm:p-8", className)}
    >
      {/* Phone: title full width, then sizes beside the stamp. Wider: stamp in the top-right corner. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-4 sm:gap-x-6">
        <div className="col-span-2 min-w-0 sm:col-span-1 sm:col-start-1 sm:row-start-1">
          <h2
            id="result-heading"
            ref={headingRef}
            tabIndex={-1}
            className="text-2xl font-extrabold text-ink outline-none sm:text-3xl [font-stretch:110%]"
          >
            {title}
          </h2>
          {(summary ?? autoSummary) && <p className="mt-2 text-base text-ink-2">{summary ?? autoSummary}</p>}
        </div>
        {hasSizes && (
          <dl className="col-start-1 row-start-2 mt-4 flex flex-wrap gap-x-6 gap-y-2 font-type sm:gap-x-8">
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-3">Before</dt>
              <dd className="text-lg font-bold text-ink-2 tabular">{formatBytes(before!)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-ink-3">After</dt>
              <dd className={cn("text-lg font-bold tabular", saved > 0 ? "text-image" : "text-ink")}>
                {formatBytes(after!)}
              </dd>
            </div>
          </dl>
        )}
        <Stamp
          animate
          size="md"
          className={cn(
            "col-start-2 row-start-2 mt-4 justify-self-end self-center sm:row-span-2 sm:row-start-1 sm:mt-1 sm:self-start",
            "max-sm:border-[2.5px] max-sm:px-2.5 max-sm:py-1.5 max-sm:text-[0.7rem]",
          )}
        />
      </div>

      {/* Before the preview, which can be taller than a phone's screen. */}
      <div className="mt-5 flex flex-col gap-3 sm:mt-6 sm:flex-row sm:items-center">
        <div ref={primaryRef} className="*:w-full sm:*:w-auto">
          {primary}
        </div>
        {secondary && (
          <div className="flex flex-wrap items-center gap-2 *:flex-auto sm:ml-auto sm:*:flex-none">{secondary}</div>
        )}
      </div>

      {children && <div className="mt-6">{children}</div>}
    </section>
  );
}

export { Download as DownloadIcon };
