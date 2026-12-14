"use client";

import React, { useId, useMemo, useState } from "react";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import ToolsGrid from "@/components/ToolsGrid";
import { DRAWERS, searchTools, type DrawerKey } from "@/components/site/catalog";

const drawerFront = {
  image: "bg-image-tint border-image/30",
  pdf: "bg-pdf-tint border-pdf/30",
};

const holderText = {
  image: "text-image",
  pdf: "text-pdf",
};

/**
 * The file cabinet: every tool as an index card, filed in its drawer, with
 * one filter box across all drawers shown. Each drawer has a front with a
 * card-holder label, like the steel cabinet it is named after.
 */
export default function FileCabinet({
  drawers = ["image", "pdf"],
  heading,
  headingId,
  intro,
  drawerHeadingLevel = "h3",
}: {
  drawers?: DrawerKey[];
  /** Visible h2 for the cabinet. Omit when the page heading already names it. */
  heading?: string;
  headingId?: string;
  intro?: React.ReactNode;
  drawerHeadingLevel?: "h2" | "h3";
}) {
  const [query, setQuery] = useState("");
  const inputId = useId();
  const statusId = useId();
  const fallbackHeadingId = useId();
  const labelledBy = headingId ?? fallbackHeadingId;

  const results = useMemo(
    () =>
      drawers.map((key) => ({
        drawer: DRAWERS[key],
        tools: searchTools(query, DRAWERS[key].tools),
      })),
    [drawers, query],
  );
  const total = results.reduce((n, r) => n + r.tools.length, 0);
  const all = drawers.reduce((n, key) => n + DRAWERS[key].tools.length, 0);
  const cardLevel = drawerHeadingLevel === "h2" ? "h3" : "h4";
  const DrawerHeading = drawerHeadingLevel;

  return (
    <section aria-labelledby={heading ? labelledBy : undefined} aria-label={heading ? undefined : "All tools"}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {heading && (
            <h2 id={labelledBy} className="text-2xl font-extrabold text-ink [font-stretch:112%] sm:text-4xl">
              {heading}
            </h2>
          )}
          {intro && <div className="mt-2 max-w-[60ch] text-ink-2">{intro}</div>}
        </div>
        <div className="w-full sm:w-80">
          <label htmlFor={inputId} className="mb-1.5 block text-sm font-semibold text-ink-2">
            Filter tools
          </label>
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
            <input
              id={inputId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="compress, merge, jpg…"
              aria-describedby={statusId}
              autoComplete="off"
              enterKeyHint="search"
              className="target h-11 w-full rounded-md border border-rule-strong bg-card pr-10 pl-9 text-base text-ink placeholder:text-ink-3 focus:border-ink [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="target absolute top-1/2 right-1 inline-flex -translate-y-1/2 items-center justify-center rounded-md text-ink-3 hover:text-ink"
              >
                <X aria-hidden className="size-4" />
                <span className="sr-only">Clear filter</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <p id={statusId} aria-live="polite" className="mt-3 text-sm text-ink-3">
        {query ? (
          <>
            <span className="font-type tabular">{total}</span> of <span className="font-type tabular">{all}</span> tools
            match “{query.trim()}”.
          </>
        ) : (
          <>
            <span className="font-type tabular">{all}</span> tools, all free, all on this device.
          </>
        )}
      </p>

      <div className="mt-8 flex flex-col gap-12">
        {results.map(({ drawer, tools }) => (
          <section key={drawer.key} aria-labelledby={`${labelledBy}-${drawer.key}`}>
            {/* Drawer front with a card-holder label and a pull handle. */}
            <div
              className={cn(
                "flex items-center justify-between gap-4 rounded-md border px-3 py-2.5 sm:px-4",
                drawerFront[drawer.key],
              )}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div className="rounded-sm border border-rule-strong/60 bg-card px-3 py-1 shadow-[inset_0_1px_2px_rgb(29_28_26/0.12)]">
                  <DrawerHeading
                    id={`${labelledBy}-${drawer.key}`}
                    className={cn("text-lg font-black [font-stretch:115%] sm:text-xl", holderText[drawer.key])}
                  >
                    <Link href={drawer.href} className="underline-offset-4 hover:underline">
                      {drawer.label}
                    </Link>
                  </DrawerHeading>
                </div>
                <span className="hidden text-sm text-ink-2 sm:inline">{drawer.blurb}</span>
              </div>
              <span className="shrink-0 font-type text-sm text-ink-2 tabular">
                {tools.length}
                {query ? ` of ${drawer.tools.length}` : ""} {drawer.tools.length === 1 ? "tool" : "tools"}
              </span>
            </div>

            {tools.length ? (
              <ToolsGrid tools={tools} headingLevel={cardLevel} className="mt-4 sm:mt-5" />
            ) : (
              <p className="mt-4 text-sm text-ink-3">Nothing in this drawer matches.</p>
            )}
          </section>
        ))}
      </div>

      {query && total === 0 && (
        <div className="mt-6 rounded-md border border-rule bg-card p-4 text-ink-2">
          <p>
            No tool matches “{query.trim()}”. Try a simpler word such as <em>compress</em>, <em>merge</em>,{" "}
            <em>resize</em> or <em>word</em>.
          </p>
          <button
            type="button"
            onClick={() => setQuery("")}
            className="target mt-2 font-semibold text-ink underline underline-offset-4"
          >
            Show every tool
          </button>
        </div>
      )}
    </section>
  );
}
