import React from "react";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * Two-column working area for single-file tools, used inside a Folder.
 *
 * Wide screens: the file, its preview and the settings fill the left column;
 * a sticky summary with the one primary action sits on the right, so the
 * button never scrolls away from the settings it applies.
 * Phones: one column in reading order (file, notes, settings, then the action).
 */
export function Workspace({
  children,
  aside,
  className,
}: {
  /** File ledger, preview, notes and settings. */
  children: React.ReactNode;
  /** Usually an <ActionPanel>. */
  aside: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-0 xl:grid-cols-[minmax(0,1fr)_22rem]", className)}>
      <div className="min-w-0 space-y-6 lg:pr-8">{children}</div>
      <div className="border-t border-rule pt-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-8">
        <div className="space-y-5 lg:sticky lg:top-20">{aside}</div>
      </div>
    </div>
  );
}

/**
 * The right-hand summary: what will come out, then the action.
 * The summary list is a wide-screen aid; on phones the settings sit directly
 * above the button, so only the action shows.
 */
export function ActionPanel({
  title,
  summary,
  children,
  status,
}: {
  /** e.g. "Your PDF" */
  title: string;
  summary: { label: string; value: React.ReactNode }[];
  /** The primary button (rendered full width). */
  children: React.ReactNode;
  /** Progress or working message shown under the button. */
  status?: React.ReactNode;
}) {
  return (
    <>
      <div className="hidden lg:block">
        <h3 className="font-type text-xs font-bold uppercase tracking-wider text-ink-3">{title}</h3>
        <dl className="mt-3 divide-y divide-rule border-y border-rule">
          {summary.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5 text-sm">
              <dt className="text-ink-3">{row.label}</dt>
              <dd className="text-right font-bold text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="space-y-3 *:first:w-full">
        {children}
        {status}
      </div>
      <p className="hidden items-center gap-2 text-xs text-ink-3 lg:flex">
        <ShieldCheck aria-hidden className="size-4 shrink-0 text-image" />
        Made on this device. The file never leaves it.
      </p>
    </>
  );
}
