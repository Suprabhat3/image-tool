import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import type { ToolCard } from "@/lib/tools-config";
import { firstSentence, groupTab, keywordHint, shortLine } from "@/components/site/catalog";

/* Divider cards in a real file box have their tabs cut at staggered positions. */
const TAB_OFFSET = ["sm:left-4", "sm:left-[38%]", "sm:right-4"];

const tabTone = {
  image: "bg-image text-white",
  pdf: "bg-pdf text-white",
};

const ruleTone = {
  image: "border-image",
  pdf: "border-pdf",
};

/**
 * One tool as an index card: a cut tab naming its group, the title over a
 * coloured rule, a one-line description on ruled lines, and the search phrase
 * people type for it in typewriter. On phones it collapses to a dense row.
 */
export function IndexCard({
  tool,
  index = 0,
  headingLevel = "h3",
}: {
  tool: ToolCard;
  index?: number;
  headingLevel?: "h3" | "h4";
}) {
  const Heading = headingLevel;
  const drawer = tool.category;
  return (
    <li className="relative sm:pt-6">
      <span
        aria-hidden="true"
        className={cn(
          "absolute top-0 hidden rounded-t-[7px] px-3 pt-1 pb-1.5 font-type text-xs font-bold uppercase tracking-wide sm:block",
          tabTone[drawer],
          TAB_OFFSET[index % TAB_OFFSET.length],
        )}
      >
        {groupTab(tool)}
      </span>
      <Link
        href={tool.href}
        className={cn(
          "group relative flex h-full items-center gap-3 border-b border-rule bg-card px-1 py-3 transition-[box-shadow,transform,border-color] duration-200 ease-out",
          "sm:flex-col sm:items-stretch sm:gap-0 sm:rounded-md sm:border sm:border-rule sm:px-0 sm:py-0 sm:shadow-paper",
          "sm:hover:-translate-y-0.5 sm:hover:border-rule-strong sm:hover:shadow-lift",
        )}
      >
        <span
          aria-hidden="true"
          className={cn("w-16 shrink-0 self-start pt-1 font-type text-[0.7rem] font-bold uppercase tracking-wide sm:hidden", drawer === "image" ? "text-image" : "text-pdf")}
        >
          {groupTab(tool)}
        </span>
        <div className={cn("min-w-0 flex-1 sm:flex-none sm:border-b-2 sm:px-4 sm:pt-3 sm:pb-2", ruleTone[drawer])}>
          <Heading className="text-base font-extrabold leading-snug text-ink [font-stretch:108%] sm:text-lg">
            {tool.title}
          </Heading>
          <span className="block truncate text-sm text-ink-3 sm:hidden">{shortLine(tool)}.</span>
        </div>
        <span className="ruled hidden flex-1 px-4 pt-[0.35rem] pb-2 text-[0.95rem] leading-8 text-ink-2 sm:block">
          {firstSentence(tool)}
        </span>
        <span className="hidden items-center justify-between gap-3 px-4 pb-3 sm:flex">
          <span className="truncate font-type text-xs text-ink-3">“{keywordHint(tool)}”</span>
          <ArrowRight
            aria-hidden
            className="size-4 shrink-0 text-ink-3 transition-transform group-hover:translate-x-0.5 group-hover:text-ink"
          />
        </span>
        <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-3 sm:hidden" />
      </Link>
    </li>
  );
}

/** A drawer's worth of index cards. List-like on phones, a card box from sm up. */
export default function ToolsGrid({
  tools,
  headingLevel = "h3",
  className,
}: {
  tools: ToolCard[];
  headingLevel?: "h3" | "h4";
  className?: string;
}) {
  return (
    <ul
      role="list"
      className={cn("grid grid-cols-1 border-t border-rule sm:grid-cols-2 sm:gap-x-5 sm:gap-y-6 sm:border-t-0 lg:grid-cols-3", className)}
    >
      {tools.map((tool, i) => (
        <IndexCard key={tool.href} tool={tool} index={i} headingLevel={headingLevel} />
      ))}
    </ul>
  );
}
