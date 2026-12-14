"use client";

import { useState } from "react";

type Paper = "a4" | "letter" | "a3" | "a5";

/**
 * Paper size state for the PDF tools. Starts on A4, the standard in most of
 * the world, unless a preset already chose one; the user can switch to Letter
 * (or another size) from the tool's options.
 *
 * We deliberately don't guess from the browser language: many browsers outside
 * the US report `en-US`, which would wrongly pick Letter for them.
 */
export function usePaperSize<T extends Paper = Paper>(preset?: T) {
  return useState<T>((preset ?? "a4") as T);
}
