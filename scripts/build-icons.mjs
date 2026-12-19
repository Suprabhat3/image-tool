/**
 * Regenerates every raster app icon from the brand mark in app/icon.svg.
 * Run after changing the logo:  pnpm icons
 *
 *   public/android-chrome-{192,512}.png   manifest "any": the mark on a transparent background
 *   public/maskable-{192,512}.png         manifest "maskable": full-bleed paper, mark inside the safe zone
 *   public/apple-touch-icon.png           iOS fallback for /apple-touch-icon.png (matches app/apple-icon.tsx)
 *   public/favicon-{16,32}.png            legacy PNG favicons
 *   app/favicon.ico                       16 + 32 + 48, PNG-encoded entries
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const svg = readFileSync(join(root, "app/icon.svg"));

// Paper, from app/globals.css (also PAPER in lib/og-image.tsx and background_color in app/manifest.ts).
const PAPER = "#f7f3ea";

/** Renders the mark at `markSize` px, centred on a `size` px square. */
async function render(size, { markSize = size, background } = {}) {
  const mark = await sharp(svg, { density: Math.ceil((72 * markSize) / 32) * 2 })
    .resize(markSize, markSize)
    .png()
    .toBuffer();
  const offset = Math.round((size - markSize) / 2);
  return sharp({
    create: { width: size, height: size, channels: 4, background: background ?? { r: 0, g: 0, b: 0, alpha: 0 } },
  })
    .composite([{ input: mark, left: offset, top: offset }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}

/** An ICO file whose entries are PNGs (supported by every browser and Windows Vista+). */
function ico(entries) {
  const header = Buffer.alloc(6 + 16 * entries.length);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(entries.length, 4);
  let offset = header.length;
  entries.forEach(({ size, png }, i) => {
    const at = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, at); // width
    header.writeUInt8(size >= 256 ? 0 : size, at + 1); // height
    header.writeUInt8(0, at + 2); // palette colours
    header.writeUInt8(0, at + 3); // reserved
    header.writeUInt16LE(1, at + 4); // colour planes
    header.writeUInt16LE(32, at + 6); // bits per pixel
    header.writeUInt32LE(png.length, at + 8);
    header.writeUInt32LE(offset, at + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...entries.map((e) => e.png)]);
}

const out = (path, data) => {
  writeFileSync(join(root, path), data);
  console.log(`  ${path}`);
};

console.log("Icons from app/icon.svg:");

for (const size of [192, 512]) {
  out(`public/android-chrome-${size}x${size}.png`, await render(size));
  // Maskable: launchers crop to a circle of 80% diameter. At 68% the mark's
  // corners sit about 36% from centre, inside that 40% radius.
  out(`public/maskable-${size}x${size}.png`, await render(size, { markSize: Math.round(size * 0.68), background: PAPER }));
}

// Same framing as renderMarkIcon() in lib/og-image.tsx.
out("public/apple-touch-icon.png", await render(180, { markSize: Math.round(180 * 0.78), background: PAPER }));

for (const size of [16, 32]) out(`public/favicon-${size}x${size}.png`, await render(size));

const icoSizes = [16, 32, 48];
out("app/favicon.ico", ico(await Promise.all(icoSizes.map(async (size) => ({ size, png: await render(size) })))));
