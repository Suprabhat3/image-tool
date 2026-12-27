"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileQuestion } from "lucide-react";
import FileDrop from "@/components/ui/FileDrop";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { handOff } from "@/lib/handoff";
import { detectKind, formatBytes, type AcceptKind } from "@/utils/files";
import { choiceLabel, KIND_NOUN, toolsForKind } from "@/components/site/catalog";
import type { ToolCard } from "@/lib/tools-config";

type FileKind = Exclude<AcceptKind, "any">;

interface Group {
  kind: FileKind;
  files: File[];
  tools: ToolCard[];
}

function sentenceFor(groups: Group[]): string {
  if (groups.length === 0) return "We don’t have a tool for this kind of file yet.";
  if (groups.length > 1) return "These are different kinds of files. Pick what to do with each.";
  const { kind, files } = groups[0];
  const [one, many] = KIND_NOUN[kind];
  const noun = files.length === 1 ? one : `${files.length} ${many}`;
  const lead = files.length === 1 ? `This is ${noun}.` : `These are ${noun}.`;
  return `${lead[0].toUpperCase()}${lead.slice(1)} What do you want to do?`;
}

const drawerButton = {
  image: "hover:border-image focus-visible:border-image",
  pdf: "hover:border-pdf focus-visible:border-pdf",
};

const drawerTab = {
  image: "text-image",
  pdf: "text-pdf",
};

/**
 * The universal drop area. A visitor drops (or picks, or pastes) any file;
 * we read what kind it is on this device and offer only the tools that fit.
 * Choosing one hands the files to that tool, so they are not picked twice.
 */
export default function DropRouter({
  accept = ["any"],
  title,
  hint,
  buttonLabel = "Choose a file",
}: {
  accept?: AcceptKind[];
  title?: string;
  hint?: string;
  buttonLabel?: string;
}) {
  const router = useRouter();
  const [files, setFiles] = useState<File[] | null>(null);
  const [opening, setOpening] = useState<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const { groups, unknown } = useMemo(() => {
    if (!files) return { groups: [] as Group[], unknown: [] as File[] };
    const byKind = new Map<FileKind, File[]>();
    const unknownFiles: File[] = [];
    for (const f of files) {
      const kind = detectKind(f);
      if (!kind || kind === "any") unknownFiles.push(f);
      else byKind.set(kind, [...(byKind.get(kind) ?? []), f]);
    }
    return {
      groups: [...byKind.entries()].map(([kind, list]) => ({ kind, files: list, tools: toolsForKind(kind, list.length) })),
      unknown: unknownFiles,
    };
  }, [files]);

  // Move focus to the question so keyboard and screen-reader users land on it.
  useEffect(() => {
    if (files) headingRef.current?.focus();
  }, [files]);

  const choose = useCallback(
    (tool: ToolCard, list: File[]) => {
      setOpening(tool.href);
      handOff(list, tool.href);
      router.push(tool.href);
    },
    [router],
  );

  if (!files) {
    return (
      <FileDrop
        accept={accept}
        multiple
        allowPaste
        onFiles={setFiles}
        title={title}
        hint={hint}
        buttonLabel={buttonLabel}
      />
    );
  }

  const shown = files.slice(0, 4);

  return (
    <div className="animate-folder">
      <h2
        ref={headingRef}
        tabIndex={-1}
        className="text-xl font-extrabold text-ink outline-none [font-stretch:110%] sm:text-2xl"
      >
        {sentenceFor(groups)}
      </h2>

      {/* The files, listed like entries on a ledger sheet. */}
      <ul role="list" className="mt-3 divide-y divide-rule border-y border-rule">
        {shown.map((f, i) => (
          <li key={`${f.name}-${i}`} className="flex items-baseline justify-between gap-3 py-1.5 font-type text-sm">
            <span className="min-w-0 text-ink [overflow-wrap:anywhere]">{f.name}</span>
            <span className="shrink-0 text-ink-3 tabular">{formatBytes(f.size)}</span>
          </li>
        ))}
        {files.length > shown.length && (
          <li className="py-1.5 font-type text-sm text-ink-3">
            and {files.length - shown.length} more
          </li>
        )}
      </ul>

      <div className="mt-5 flex flex-col gap-6">
        {groups.map((group) => (
          <div key={group.kind}>
            {groups.length > 1 && (
              <h3 className="mb-2 text-base font-bold text-ink">
                {group.files.length === 1
                  ? `${KIND_NOUN[group.kind][0][0].toUpperCase()}${KIND_NOUN[group.kind][0].slice(1)}`
                  : `${group.files.length} ${KIND_NOUN[group.kind][1]}`}
              </h3>
            )}
            <ul role="list" className="grid gap-2 sm:grid-cols-2">
              {group.tools.map((tool, i) => (
                <li key={tool.href}>
                  <button
                    type="button"
                    disabled={opening !== null}
                    onClick={() => choose(tool, group.files)}
                    className={cn(
                      "target group flex w-full items-center gap-3 rounded-md border-2 bg-card px-4 py-3 text-left transition-colors",
                      "disabled:opacity-60",
                      i === 0 ? "border-ink" : "border-rule",
                      drawerButton[tool.category],
                    )}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block font-bold text-ink">{choiceLabel(tool)}</span>
                      <span className={cn("block font-type text-xs font-bold uppercase tracking-wide", drawerTab[tool.category])}>
                        {opening === tool.href ? "Opening…" : tool.title}
                      </span>
                    </span>
                    <ArrowRight
                      aria-hidden
                      className="size-5 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
                    />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ))}

        {unknown.length > 0 && (
          <div className="flex items-start gap-3 rounded-md border border-rule bg-paper p-4 text-sm text-ink-2">
            <FileQuestion aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-3" />
            <p>
              {unknown.length === 1 ? (
                <>
                  <span className="font-type text-ink [overflow-wrap:anywhere]">{unknown[0].name}</span> isn’t a kind of file these tools open.
                </>
              ) : (
                <>{unknown.length} of these files aren’t a kind these tools open.</>
              )}{" "}
              They take images (JPG, PNG, WebP, HEIC), PDFs, Word, Excel, PowerPoint, HTML and Markdown files.
            </p>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule pt-4">
        <Button variant="secondary" size="sm" onClick={() => setFiles(null)} disabled={opening !== null}>
          Choose different files
        </Button>
        <p className="text-sm text-ink-3">Your files are still only on this device.</p>
      </div>
    </div>
  );
}
