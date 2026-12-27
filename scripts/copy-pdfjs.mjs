#!/usr/bin/env node
/**
 * Copies pdf.js's helper files into public/pdfjs, where the browser can load them.
 *
 * Without them pdf.js leaves some scans blank (JPEG 2000 and JBIG2 pictures) and
 * can't read some Chinese, Japanese and Korean text. They come from the installed
 * pdfjs-dist, so they always match its version.
 *
 * public/pdfjs is generated: do not edit it, and do not commit it.
 */
import { cpSync, mkdirSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { createRequire } from "node:module";

const source = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
const target = join(process.cwd(), "public", "pdfjs");

/** Fallbacks for browsers without WebAssembly, and form scripting, which the site doesn't use. */
const UNUSED = /_nowasm_fallback\.js$|^quickjs/;

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const folder of ["wasm", "cmaps", "standard_fonts"]) {
  cpSync(join(source, folder), join(target, folder), {
    recursive: true,
    filter: (path) => !UNUSED.test(basename(path)),
  });
}
