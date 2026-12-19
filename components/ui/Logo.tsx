import React from "react";
import { cn } from "@/lib/cn";
import { siteName } from "@/lib/seo";

/**
 * NothingUploaded mark: a small manila folder with a green (Image) and blue (PDF)
 * index tab. The wordmark is set in Archivo, wide and heavy, like a
 * label-maker strip. The name comes from one constant so a rename is a
 * one-line change.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <path d="M3 9.5a2 2 0 0 1 2-2h6.2l2.2 2.4H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#d4ad5f" />
      <rect x="6" y="4" width="9" height="5" rx="1.4" fill="#2e6b47" />
      <rect x="16.5" y="5.5" width="9" height="5" rx="1.4" fill="#24508f" />
      <path d="M3 13a2 2 0 0 1 2-2h22a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#e6c987" />
      <path d="M9 17.5h14M9 21.5h9" stroke="#4f3b18" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** "NothingUploaded" -> ["Nothing", "Uploaded"]: where the wordmark may break. */
const nameParts = siteName.split(/(?<=[a-z])(?=[A-Z])/);

/**
 * `stack` sets the name on two lines below the xl breakpoint, so the header
 * keeps room for its buttons on phones and tablets.
 */
export function Logo({
  className,
  tone = "ink",
  stack = false,
}: {
  className?: string;
  tone?: "ink" | "light";
  stack?: boolean;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span
        className={cn(
          "font-black tracking-[-0.02em] [font-stretch:118%]",
          stack ? "flex flex-col text-[15px] leading-[0.95] xl:flex-row xl:text-xl xl:leading-normal" : "text-xl",
          tone === "light" ? "text-white" : "text-ink",
        )}
      >
        {stack ? nameParts.map((part) => <span key={part}>{part}</span>) : siteName}
      </span>
    </span>
  );
}
