#!/usr/bin/env node
/**
 * Builds public/sw.js, the offline service worker, from the finished Next.js build.
 *
 * Runs after `next build` (see the "build" script in package.json). It lists
 * everything a visitor needs to use every tool without a connection:
 *   - every prerendered page (its HTML and its RSC payload, for client-side navigation),
 *   - every file in .next/static (JS, CSS, fonts, the pdf.js worker, WebAssembly),
 *   - the Office fonts, pdf.js helper files and app icons in public/, and the metadata routes (manifest, icons).
 * It then writes that list and the build ID at the top of worker/service-worker.js.
 *
 * Hashed /_next/static files never change, so they carry no revision. Every other
 * file gets a content hash, so an update downloads only what actually changed.
 *
 * public/sw.js is generated: do not edit it, and do not commit it.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, posix, relative, sep } from "node:path";
import { brotliCompressSync, constants as zlib } from "node:zlib";

const root = process.cwd();
const distDir = join(root, ".next");
const publicDir = join(root, "public");
const templatePath = join(root, "worker", "service-worker.js");
const outPath = join(publicDir, "sw.js");

/** Files from public/ that the app needs offline. Everything else there is left out. */
const PUBLIC_INCLUDE = [
  /^fonts\/.+\.woff2$/,
  /^pdfjs\/.+\.(wasm|bcmap|pfb|ttf)$/,
  /^android-chrome-\d+x\d+\.png$/,
  /^maskable-\d+x\d+\.png$/,
  /^apple-touch-icon\.png$/,
  /^favicon-\d+x\d+\.png$/,
];

/** Metadata routes worth having offline (the rest, like OG images and the sitemap, are for crawlers). */
const METADATA_ROUTES = ["/manifest.webmanifest", "/icon.svg", "/apple-icon", "/favicon.ico"];

/** Already compressed: counted as-is when estimating the download size. */
const PRECOMPRESSED = /\.(woff2?|png|jpe?g|webp|gif|ico|wasm)$/i;

function fail(message) {
  console.error(`\n[build-sw] ${message}\n`);
  process.exit(1);
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const toPosix = (p) => p.split(sep).join(posix.sep);
const hash = (buf) => createHash("sha256").update(buf).digest("hex").slice(0, 12);

/** Rough over-the-wire size: hosts serve text with Brotli. */
function transferSize(file, buf) {
  if (PRECOMPRESSED.test(file)) return buf.length;
  return brotliCompressSync(buf, { params: { [zlib.BROTLI_PARAM_QUALITY]: 5 } }).length;
}

if (!existsSync(join(distDir, "BUILD_ID"))) fail("No Next.js build found. Run `next build` first.");
if (!existsSync(templatePath)) fail(`Missing service worker template: ${relative(root, templatePath)}`);

const buildId = readFileSync(join(distDir, "BUILD_ID"), "utf8").trim();
const prerender = JSON.parse(readFileSync(join(distDir, "prerender-manifest.json"), "utf8"));
const serverApp = join(distDir, "server", "app");

let totalBytes = 0;
let transferBytes = 0;
const assets = [];
const pages = [];

function addAsset(url, file, buf, rev) {
  assets.push({ url, rev, size: buf.length });
  totalBytes += buf.length;
  transferBytes += transferSize(file, buf);
}

// 1. Everything Next emitted for the browser. Content-hashed, so no revision needed.
for (const file of walk(join(distDir, "static"))) {
  if (file.endsWith(".map")) continue;
  const url = `/_next/static/${toPosix(relative(join(distDir, "static"), file))}`;
  addAsset(url, file, readFileSync(file), null);
}

// 2. Selected public files (Office fonts, pdf.js helpers, icons), revisioned by content.
for (const file of walk(publicDir)) {
  const rel = toPosix(relative(publicDir, file));
  if (!PUBLIC_INCLUDE.some((re) => re.test(rel))) continue;
  const buf = readFileSync(file);
  addAsset(`/${rel}`, file, buf, hash(buf));
}

// 3. Metadata routes, revisioned by their prerendered body.
for (const route of METADATA_ROUTES) {
  if (!prerender.routes[route]) continue;
  const body = [join(serverApp, `${route.slice(1)}.body`), join(serverApp, route.slice(1))].find(
    (p) => existsSync(p) && statSync(p).isFile(),
  );
  if (!body) fail(`Prerendered output for ${route} not found.`);
  addAsset(route, body, readFileSync(body), hash(readFileSync(body)));
}

// 4. Every prerendered page: HTML for opening it, RSC payload for navigating to it.
for (const [route, info] of Object.entries(prerender.routes)) {
  if (!info.dataRoute || route.startsWith("/_")) continue;
  const base = route === "/" ? "index" : route.slice(1);
  const htmlFile = join(serverApp, `${base}.html`);
  const rscFile = join(serverApp, `${base}.rsc`);
  if (!existsSync(htmlFile) || !existsSync(rscFile)) fail(`Prerendered files for ${route} not found.`);
  const html = readFileSync(htmlFile);
  const rsc = readFileSync(rscFile);
  pages.push({ url: route, size: html.length + rsc.length });
  totalBytes += html.length + rsc.length;
  transferBytes += transferSize(htmlFile, html) + transferSize(rscFile, rsc);
}

if (pages.length === 0) fail("No prerendered pages found; offline mode needs static pages.");

pages.sort((a, b) => a.url.localeCompare(b.url));
assets.sort((a, b) => a.url.localeCompare(b.url));

const manifest = {
  id: buildId,
  builtAt: new Date().toISOString(),
  totalBytes,
  transferBytes,
  pages,
  assets,
};

const header =
  "// Generated by scripts/build-sw.mjs from worker/service-worker.js. Do not edit.\n" +
  `self.__TT_BUILD = ${JSON.stringify(manifest)};\n\n`;

writeFileSync(outPath, header + readFileSync(templatePath, "utf8"));

const mb = (n) => (n / 1024 / 1024).toFixed(1);
console.log(
  `[build-sw] public/sw.js for build ${buildId}: ${pages.length} pages, ${assets.length} files, ` +
    `${mb(totalBytes)} MB on device, ~${mb(transferBytes)} MB to download.`,
);
