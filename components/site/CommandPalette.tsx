"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { allTools, type ToolCard } from "@/lib/tools-config";
import { DRAWERS, groupTab, searchTools, shortLine, type DrawerKey } from "@/components/site/catalog";

const groupTone: Record<DrawerKey, string> = {
  image: "bg-image text-white",
  pdf: "bg-pdf text-white",
};

/**
 * Tool search (Ctrl K / ⌘ K): a native modal <dialog> holding a combobox.
 * Focus stays in the input; arrow keys move the active option
 * (aria-activedescendant), Enter opens it. The browser handles Esc, the
 * inert page behind, and returning focus to whatever opened it.
 */
export default function CommandPalette({
  dialogRef,
  showKeyHints,
}: {
  dialogRef: React.RefObject<HTMLDialogElement | null>;
  showKeyHints: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const baseId = useId();
  const listId = `${baseId}-list`;
  const labelId = `${baseId}-label`;

  const groups = useMemo(() => {
    const matches = searchTools(query, allTools);
    return (["image", "pdf"] as DrawerKey[])
      .map((key) => ({ key, label: DRAWERS[key].label, tools: matches.filter((t) => t.category === key) }))
      .filter((g) => g.tools.length);
  }, [query]);
  const flat = useMemo(() => groups.flatMap((g) => g.tools), [groups]);
  const indexOf = useMemo(() => new Map(flat.map((t, i) => [t.href, i])), [flat]);
  const activeIndex = Math.min(active, Math.max(0, flat.length - 1));
  const optionId = (i: number) => `${baseId}-opt-${i}`;

  // Light dismiss where <dialog closedby="any"> is not supported (Safari).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || "closedBy" in HTMLDialogElement.prototype) return;
    let pressedOutside = false;
    const outside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const down = (e: PointerEvent) => (pressedOutside = outside(e));
    const up = (e: PointerEvent) => {
      if (pressedOutside && outside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", down);
    dialog.addEventListener("pointerup", up);
    return () => {
      dialog.removeEventListener("pointerdown", down);
      dialog.removeEventListener("pointerup", up);
    };
  }, [dialogRef]);

  // Start fresh every time it closes.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const reset = () => {
      setQuery("");
      setActive(0);
    };
    dialog.addEventListener("close", reset);
    return () => dialog.removeEventListener("close", reset);
  }, [dialogRef]);

  useEffect(() => {
    listRef.current?.querySelector(`[id="${optionId(activeIndex)}"]`)?.scrollIntoView({ block: "nearest" });
    // optionId is derived from a stable id
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeIndex]);

  const open = (tool: ToolCard) => {
    dialogRef.current?.close();
    router.push(tool.href);
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!flat.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActive((activeIndex + 1) % flat.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActive((activeIndex - 1 + flat.length) % flat.length);
    } else if (e.key === "Home" && e.ctrlKey) {
      e.preventDefault();
      setActive(0);
    } else if (e.key === "End" && e.ctrlKey) {
      e.preventDefault();
      setActive(flat.length - 1);
    } else if (e.key === "Enter") {
      e.preventDefault();
      open(flat[activeIndex]);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={labelId}
      className={cn(
        "m-0 mx-auto mt-[8vh] w-[min(40rem,calc(100%-1.5rem))] max-w-none overflow-hidden rounded-lg border border-rule-strong bg-paper p-0 text-ink shadow-lift",
        "max-h-[min(36rem,84dvh)] overscroll-contain open:flex open:flex-col",
        "backdrop:overflow-hidden backdrop:overscroll-contain backdrop:bg-ink/55",
      )}
    >
      <div className="flex items-center gap-2 border-b border-rule bg-card px-3 sm:px-4">
        <Search aria-hidden className="size-5 shrink-0 text-ink-3" />
        <label id={labelId} htmlFor={`${baseId}-input`} className="sr-only">
          Find a tool
        </label>
        <input
          ref={inputRef}
          id={`${baseId}-input`}
          type="text"
          role="combobox"
          aria-expanded="true"
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={flat.length ? optionId(activeIndex) : undefined}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="go"
          placeholder="Find a tool: compress, merge, jpg to pdf…"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          className="h-14 min-w-0 flex-1 bg-transparent text-base text-ink placeholder:text-ink-3 focus:outline-none sm:text-lg"
        />
        <form method="dialog">
          <button
            type="submit"
            className="target inline-flex items-center rounded-md px-2 text-sm font-semibold text-ink-2 hover:bg-ink/5 hover:text-ink"
          >
            Close
          </button>
        </form>
      </div>

      <div ref={listRef} id={listId} role="listbox" aria-label="Tools" className="min-h-0 flex-1 overflow-y-auto px-2 py-2 sm:px-3">
        {groups.map((group) => (
          <div key={group.key} role="group" aria-labelledby={`${baseId}-g-${group.key}`} className="py-1">
            <div id={`${baseId}-g-${group.key}`} className="px-2 pt-2 pb-1.5">
              <span className={cn("rounded-sm px-2 py-0.5 font-type text-xs font-bold uppercase tracking-wide", groupTone[group.key])}>
                {group.label}
              </span>
            </div>
            {group.tools.map((tool) => {
              const i = indexOf.get(tool.href) ?? 0;
              const isActive = i === activeIndex;
              return (
                <div
                  key={tool.href}
                  id={optionId(i)}
                  role="option"
                  aria-selected={isActive}
                  onClick={() => open(tool)}
                  onPointerMove={() => active !== i && setActive(i)}
                  className={cn(
                    "target flex cursor-pointer items-center gap-3 rounded-md border-2 px-3 py-2",
                    isActive ? "border-ink bg-card" : "border-transparent",
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold text-ink">{tool.title}</span>
                    <span className="block truncate text-sm text-ink-3">{shortLine(tool)}</span>
                  </span>
                  <span className="hidden shrink-0 font-type text-xs uppercase text-ink-3 sm:inline">{groupTab(tool)}</span>
                </div>
              );
            })}
          </div>
        ))}
        {!flat.length && (
          <p className="px-3 py-6 text-ink-2">
            No tool matches “{query.trim()}”. Try a simpler word such as <em>compress</em>, <em>merge</em> or{" "}
            <em>word</em>.
          </p>
        )}
      </div>

      <p className="border-t border-rule bg-card px-4 py-2 text-xs text-ink-3" aria-live="polite">
        <span className="font-type tabular">{flat.length}</span> {flat.length === 1 ? "tool" : "tools"}
        {showKeyHints && <span className="hidden sm:inline"> · Arrow keys to move, Enter to open, Esc to close</span>}
      </p>
    </dialog>
  );
}
