import React from "react";
import { Download, Loader2 } from "lucide-react";
import { formatBytes } from "@/utils/files";

/** What a download button says. The size drops under the label when a phone has no room beside it. */
export function DownloadLabel({ size, busy, children }: { size: number; busy?: boolean; children: React.ReactNode }) {
  const Icon = busy ? Loader2 : Download;
  return (
    <>
      <Icon aria-hidden className={busy ? "size-5 shrink-0 animate-spin" : "size-5 shrink-0"} />
      <span className="flex min-w-0 flex-wrap items-baseline justify-center gap-x-2.5">
        <span>{children}</span>{" "}
        <span className="font-type text-sm font-bold whitespace-nowrap opacity-80 tabular">{formatBytes(size)}</span>
      </span>
    </>
  );
}
