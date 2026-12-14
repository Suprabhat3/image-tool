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

export function handOff(files: File[], href: string) {
  pending = { href, files };
}

/** Returns and clears files waiting for this tool, or [] if none. */
export function takeHandoff(href: string): File[] {
  if (!pending || pending.href !== href) return [];
  const { files } = pending;
  pending = null;
  return files;
}

export function hasHandoff(href: string): boolean {
  return !!pending && pending.href === href;
}
