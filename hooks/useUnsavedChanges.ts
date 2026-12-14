"use client";

import { useEffect } from "react";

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
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [active]);
}
