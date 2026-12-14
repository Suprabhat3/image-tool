import React from "react";
import { cn } from "@/lib/cn";

type Tone = "image" | "pdf" | "neutral";

const tabTone: Record<Tone, string> = {
  image: "bg-image text-white",
  pdf: "bg-pdf text-white",
  neutral: "bg-manila-deep text-manila-ink",
};

/**
 * A stack of manila folders seen from the front: two folders filed behind,
 * their index tabs showing, and the front folder open with the work inside.
 * The back folders are scenery; the front folder is the real container.
 */
export default function FolderStack({
  frontTab,
  frontTone = "neutral",
  backTabs = [
    { label: "PDF", tone: "pdf" },
    { label: "Image", tone: "image" },
  ],
  aside,
  children,
  className,
}: {
  frontTab: React.ReactNode;
  frontTone?: Tone;
  backTabs?: { label: string; tone: Tone }[];
  /** Absolutely placed over the top-right of the stack (e.g. a small stamp on phones). */
  aside?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  const [back, middle] = backTabs;
  return (
    <div className={cn("relative pt-6 sm:pt-10", className)}>
      {back && (
        <div aria-hidden="true" className="absolute inset-x-3 top-0 h-28 sm:inset-x-6">
          <span
            className={cn(
              "absolute top-0 right-4 rounded-t-[10px] px-4 pt-1.5 pb-3 font-type text-sm font-bold uppercase tracking-wide sm:right-10",
              tabTone[back.tone],
            )}
          >
            {back.label}
          </span>
          <div className="absolute inset-x-0 top-7 bottom-0 rounded-lg border border-manila-deep bg-manila-deep" />
        </div>
      )}
      {middle && (
        <div aria-hidden="true" className="absolute inset-x-1.5 top-4 h-28 sm:inset-x-3">
          <span
            className={cn(
              "absolute top-0 right-24 rounded-t-[10px] px-4 pt-1.5 pb-3 font-type text-sm font-bold uppercase tracking-wide sm:right-44",
              tabTone[middle.tone],
            )}
          >
            {middle.label}
          </span>
          <div className="absolute inset-x-0 top-7 bottom-0 rounded-lg border border-manila-deep/80 bg-[#dcbb74]" />
        </div>
      )}

      <div className="relative animate-folder">
        <div className="flex items-end pl-4 sm:pl-6">
          <div
            className={cn(
              "inline-flex items-center gap-2 rounded-t-[10px] px-4 pt-2 pb-1.5 font-type text-sm font-bold uppercase tracking-wide",
              tabTone[frontTone],
            )}
          >
            {frontTab}
          </div>
        </div>
        <div className="rounded-lg rounded-tl-none border border-manila-deep/70 bg-manila p-2 shadow-lift sm:p-3">
          <div className="rounded-md bg-card p-3 sm:p-6">{children}</div>
        </div>
      </div>

      {aside && <div className="pointer-events-none absolute -top-1 right-0 z-10">{aside}</div>}
    </div>
  );
}
