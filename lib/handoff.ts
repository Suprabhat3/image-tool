"use client";

/**
 * Hands files from one page to another during client-side navigation.
 *
 * The homepage's universal drop area (and any "Open in <tool>" link on a
 * result screen) calls `handOff(files, href)` and then navigates with
 * next/link or router.push. The destination tool calls
 * `takeHandoff(href)` once on mount and, if files are waiting, starts with
 * them loaded, so the visitor never picks the same file twice.
 *
 * Files live only in memory on this device; a full page reload clears them.
 */

let pending: { href: string; files: File[] } | null = null;
/** Where the last files handed to a tool came from, so it can offer the way back. */
let origin: { href: string; from: string } | null = null;

/** `from` is the tool the files came from, if they should go back there afterwards. */
export function handOff(files: File[], href: string, from?: string) {
  pending = { href, files };
  origin = from ? { href, from } : null;
}

/** Returns and clears files waiting for this tool, or [] if none. */
export function takeHandoff(href: string): File[] {
  if (!pending || pending.href !== href) return [];
  const { files } = pending;
  pending = null;
  return files;
}

/** The tool that sent files to this one and expects them back, if any. */
export function handoffOrigin(href: string): string | null {
  return origin?.href === href ? origin.from : null;
}

export function hasHandoff(href: string): boolean {
  return !!pending && pending.href === href;
}
