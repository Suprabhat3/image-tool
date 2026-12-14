"use client";

import { useEffect, useState } from "react";

export interface Platform {
  /** Apple keyboard (macOS, iPadOS with keyboard). */
  isMac: boolean;
  /** Primary input is a finger, not a mouse. */
  isTouch: boolean;
  /** Label for the modifier key: "⌘" on Apple, "Ctrl" elsewhere. */
  modKey: string;
  /** True once detection has run on the client (avoids SSR guesses). */
  ready: boolean;
}

const SSR_DEFAULT: Platform = { isMac: false, isTouch: false, modKey: "Ctrl", ready: false };

/**
 * Detects the visitor's device so copy, gestures, and shortcuts can speak it
 * ("tap" vs "click", "⌘ V" vs "Ctrl V", no drag hints on phones).
 */
export function usePlatform(): Platform {
  const [platform, setPlatform] = useState<Platform>(SSR_DEFAULT);

  useEffect(() => {
    const nav = navigator as Navigator & { userAgentData?: { platform?: string } };
    const name = nav.userAgentData?.platform || navigator.platform || navigator.userAgent;
    const isMac = /mac|iphone|ipad|ipod/i.test(name);
    const coarse = window.matchMedia("(pointer: coarse)");
    const update = () =>
      setPlatform({ isMac, isTouch: coarse.matches, modKey: isMac ? "⌘" : "Ctrl", ready: true });
    update();
    coarse.addEventListener("change", update);
    return () => coarse.removeEventListener("change", update);
  }, []);

  return platform;
}
