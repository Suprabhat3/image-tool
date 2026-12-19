"use client";

import { useEffect } from "react";

/** How many mounted tools currently hold work in progress. */
let activeCount = 0;

/**
 * True while any tool on this page has work in progress. Used to decide
 * whether a tab may reload itself, for example to finish an update.
 */
export function hasUnsavedWork(): boolean {
  return activeCount > 0;
}

/**
 * Warns before the tab closes or reloads while the user has work in progress
 * (selected files, unsaved edits, an un-downloaded result).
 */
export function useUnsavedChanges(active: boolean) {
  useEffect(() => {
    if (!active) return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    activeCount++;
    window.addEventListener("beforeunload", handler);
    return () => {
      activeCount--;
      window.removeEventListener("beforeunload", handler);
    };
  }, [active]);
}
