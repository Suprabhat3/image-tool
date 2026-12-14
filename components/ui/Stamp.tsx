import React from "react";
import { cn } from "@/lib/cn";

/**
 * The rubber stamp: the brand's signature mark.
 * Pressed onto finished results ("Done · never left this device") and used
 * once on the homepage as the privacy promise. Never decorative filler.
 */
export function Stamp({
  lines = ["Done", "Never left", "this device"],
  tone = "stamp",
  rotate = -6,
  animate = false,
  size = "md",
  className,
}: {
  lines?: string[];
  tone?: "stamp" | "pdf" | "image";
  rotate?: number;
  /** Plays the one-time press motion (static under reduced motion). */
  animate?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const color = { stamp: "text-stamp border-stamp", pdf: "text-pdf border-pdf", image: "text-image border-image" }[tone];
  const sizing = {
    sm: "px-2.5 py-1.5 text-[0.7rem] border-[2.5px]",
    md: "px-4 py-2.5 text-sm border-[3px]",
    lg: "px-6 py-4 text-xl border-4",
  }[size];

  return (
    <div
      role="img"
      aria-label={lines.join(" ")}
      style={{ ["--stamp-rotate" as string]: `${rotate}deg`, transform: animate ? undefined : `rotate(${rotate}deg)` }}
      className={cn(
        "inline-flex select-none flex-col items-center rounded-md font-type font-bold uppercase leading-tight tracking-wider",
        "mix-blend-multiply [box-shadow:inset_0_0_0_2px_currentColor]",
        color,
        sizing,
        animate && "animate-stamp",
        className,
      )}
    >
      {lines.map((line) => (
        <span key={line} aria-hidden="true">
          {line}
        </span>
      ))}
    </div>
  );
}
