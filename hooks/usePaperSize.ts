"use client";

import { useEffect, useState } from "react";

type Paper = "a4" | "letter" | "a3" | "a5";

/** US, Canada and a few others print on Letter; everyone else on A4. */
function prefersLetter(): boolean {
  if (typeof navigator === "undefined") return false;
  const langs = navigator.languages?.length ? navigator.languages : [navigator.language];
  const region = (langs[0] ?? "").split("-")[1]?.toUpperCase();
  return ["US", "CA", "MX", "PH", "CL", "CO", "VE", "GT", "CR", "PA", "PR"].includes(region ?? "");
}

/**
 * Paper size state that starts on the visitor's local paper (Letter in the
 * US and Canada, A4 elsewhere) unless a preset already chose one. Starts as
 * A4 on the server and corrects itself after the first render, so server and
 * client markup match.
 */
export function usePaperSize<T extends Paper = Paper>(preset?: T) {
  const state = useState<T>((preset ?? "a4") as T);
  const setPaper = state[1];
  useEffect(() => {
    if (!preset && prefersLetter()) setPaper("letter" as T);
  }, [preset, setPaper]);
  return state;
}
