/**
 * Shared artwork for generated social images and icons (next/og ImageResponse).
 * Markup here must stay within what Satori supports: flexbox only, every
 * element with more than one child sets display:flex, no CSS variables.
 *
 * Stamp & Folder palette, kept in sync with app/globals.css by hand because
 * ImageResponse can't read CSS custom properties.
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { siteName, siteUrl } from "@/lib/seo";

export const OG_SIZE = { width: 1200, height: 630 };

const PAPER = "#f7f3ea";
const CARD = "#fffdf8";
const INK = "#1d1c1a";
const INK_2 = "#45423b";
const RULE = "#ddd5c3";
const LINE = "#cfc6b2";
const MANILA = "#e6c987";
const MANILA_DEEP = "#d4ad5f";
const MANILA_SHADE = "#b98f45";
const IMAGE_GREEN = "#2e6b47";
const IMAGE_TINT = "#dcebdf";
const PDF_BLUE = "#24508f";
const STAMP_RED = "#b3362b";

/** Same geometry as LogoMark in components/ui/Logo.tsx and app/icon.svg. */
export const LOGO_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M3 9.5a2 2 0 0 1 2-2h6.2l2.2 2.4H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#d4ad5f"/><rect x="6" y="4" width="9" height="5" rx="1.4" fill="#2e6b47"/><rect x="16.5" y="5.5" width="9" height="5" rx="1.4" fill="#24508f"/><path d="M3 13a2 2 0 0 1 2-2h22a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#e6c987"/><path d="M9 17.5h14M9 21.5h9" stroke="#4f3b18" stroke-width="1.8" stroke-linecap="round"/></svg>`;

export const LOGO_MARK_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_MARK_SVG)}`;

/** A small landscape "photo": sky, sun and two hills, for the image sheet. */
const PHOTO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 104"><rect width="160" height="104" fill="${IMAGE_TINT}"/><circle cx="118" cy="30" r="13" fill="${MANILA_DEEP}"/><path d="M0 104 L0 74 L44 36 L84 72 L104 56 L160 96 L160 104 Z" fill="${IMAGE_GREEN}"/><path d="M0 104 L0 90 L30 76 L70 104 Z" fill="#245638"/></svg>`;
const PHOTO_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(PHOTO_SVG)}`;

type FontEntry = { name: string; data: ArrayBuffer; weight: 400 | 700 | 900; style: "normal" };

/**
 * The card's two typefaces, shipped with the repo (lib/og-fonts, SIL Open Font
 * License) rather than fetched from Google Fonts. Cards are drawn at build
 * time by many workers at once, and depending on the network there made
 * builds fail whenever a request was throttled or timed out.
 */
const FONT_FILES = [
  { name: "Archivo", file: "archivo-900.ttf", weight: 900 },
  { name: "Courier Prime", file: "courier-prime-700.ttf", weight: 700 },
] as const;

let fontsPromise: Promise<FontEntry[]> | null = null;

/** Loads the fonts once per process. A missing file is skipped: that text falls back to the built-in font. */
function loadFonts(): Promise<FontEntry[]> {
  fontsPromise ??= Promise.all(
    FONT_FILES.map(async ({ name, file, weight }): Promise<FontEntry | null> => {
      try {
        const buf = await readFile(join(process.cwd(), "lib", "og-fonts", file));
        const data = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer;
        return { name, data, weight, style: "normal" };
      } catch {
        return null;
      }
    }),
  ).then((list) => list.filter((f): f is FontEntry => f !== null));
  return fontsPromise;
}

const STAMP_TOP = "DONE";
const STAMP_BOTTOM = "NEVER LEFT THIS DEVICE";
const DEFAULT_PROMISES = ["NO UPLOAD", "NO SIGN-UP", "NO WATERMARK"];
const TAB_LABELS = ["IMAGE", "PDF"];

/** Width of the headline column, in px. */
const HEADING_WIDTH = 610;

/**
 * Largest headline size whose words wrap into at most three lines inside
 * HEADING_WIDTH. Satori can't measure text for us, so this estimates with a
 * per-character width that errs wide for Archivo Black-style glyphs.
 */
function fitHeading(text: string): number {
  const words = text.split(" ");
  for (const size of [96, 86, 76, 68, 60, 54]) {
    const charW = size * 0.56;
    let lines = 1;
    let used = 0;
    for (const word of words) {
      const w = word.length * charW;
      const next = used === 0 ? w : used + charW * 0.5 + w;
      if (next <= HEADING_WIDTH) used = next;
      else {
        lines += 1;
        used = w;
      }
    }
    if (lines <= 3) return size;
  }
  return 50;
}

/** Keeps a number with its unit ("100 KB") on one line. */
function keepUnits(text: string): string {
  return text.replace(/(\d) (KB|MB|GB|%|px)\b/g, "$1\u00a0$2");
}

interface CardOptions {
  /** Big heading. */
  heading: string;
  /** Small label above the heading, in typewriter type (e.g. "PDF TOOLS"). */
  eyebrow?: string;
  /** Tab colour for the eyebrow. */
  drawer?: "image" | "pdf";
  /** Short promises under the heading. */
  promises?: string[];
}

/** A diamond bullet, like the ones on the homepage. */
function Diamond() {
  return <div style={{ display: "flex", width: 12, height: 12, background: STAMP_RED, transform: "rotate(45deg)" }} />;
}

/** Ruled text lines on a sheet of paper. */
function Lines({ widths, color = LINE }: { widths: number[]; color?: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 11 }}>
      {widths.map((w, i) => (
        <div key={i} style={{ display: "flex", width: w, height: 8, borderRadius: 4, background: color }} />
      ))}
    </div>
  );
}

/**
 * The illustration: a manila folder holding a photo and a PDF, stamped DONE.
 * Drawn with plain boxes in a 430×440 frame.
 */
function FolderArt({ type }: { type?: string }) {
  return (
    <div style={{ display: "flex", position: "relative", width: 430, height: 440 }}>
      {/* Back of the folder. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 92,
          width: 430,
          height: 330,
          background: MANILA_DEEP,
          borderRadius: 16,
        }}
      />

      {/* PDF page, leaning right. */}
      <div
        style={{
          position: "absolute",
          left: 196,
          top: 8,
          width: 196,
          height: 250,
          display: "flex",
          flexDirection: "column",
          padding: "22px 22px",
          background: CARD,
          border: `2px solid ${RULE}`,
          borderRadius: 8,
          transform: "rotate(7deg)",
          boxShadow: "0 6px 0 rgba(29, 28, 26, 0.08)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignSelf: "flex-start",
            padding: "3px 10px",
            background: PDF_BLUE,
            color: "#ffffff",
            borderRadius: 4,
            fontFamily: type,
            fontWeight: 700,
            fontSize: 17,
            letterSpacing: 1,
          }}
        >
          PDF
        </div>
        <div style={{ display: "flex", marginTop: 20 }}>
          <Lines widths={[148, 132, 150, 110, 140, 96]} />
        </div>
      </div>

      {/* Photo print, leaning left. */}
      <div
        style={{
          position: "absolute",
          left: 34,
          top: 30,
          width: 206,
          height: 236,
          display: "flex",
          flexDirection: "column",
          padding: 16,
          background: CARD,
          border: `2px solid ${RULE}`,
          borderRadius: 8,
          transform: "rotate(-6deg)",
          boxShadow: "0 6px 0 rgba(29, 28, 26, 0.08)",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={PHOTO_DATA_URI} width={170} height={110} style={{ borderRadius: 4 }} />
        <div style={{ display: "flex", marginTop: 18 }}>
          <Lines widths={[132, 104]} />
        </div>
      </div>

      {/* Index tabs on the front flap. */}
      {TAB_LABELS.map((label, i) => (
        <div
          key={label}
          style={{
            position: "absolute",
            left: i === 0 ? 26 : 172,
            top: 190,
            width: 130,
            height: 44,
            display: "flex",
            justifyContent: "center",
            paddingTop: 7,
            background: i === 0 ? IMAGE_GREEN : PDF_BLUE,
            color: "#ffffff",
            borderRadius: "12px 12px 0 0",
            fontFamily: type,
            fontWeight: 700,
            fontSize: 19,
            letterSpacing: 2,
          }}
        >
          {label}
        </div>
      ))}

      {/* Front flap. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 226,
          width: 430,
          height: 214,
          display: "flex",
          background: MANILA,
          borderTop: `4px solid ${MANILA_SHADE}`,
          borderRadius: "6px 6px 16px 16px",
        }}
      />

      {/* Rubber stamp across the flap. */}
      <div
        style={{
          position: "absolute",
          left: 50,
          top: 262,
          width: 330,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          padding: "12px 0 14px",
          border: `6px solid ${STAMP_RED}`,
          borderRadius: 14,
          color: STAMP_RED,
          fontFamily: type,
          fontWeight: 700,
          transform: "rotate(-8deg)",
          background: "rgba(255, 253, 248, 0.55)",
        }}
      >
        <div style={{ display: "flex", fontSize: 60, letterSpacing: 10, lineHeight: 1 }}>{STAMP_TOP}</div>
        <div style={{ display: "flex", marginTop: 8, fontSize: 19, letterSpacing: 2 }}>{STAMP_BOTTOM}</div>
      </div>
    </div>
  );
}

/** 1200×630 social card in the Stamp & Folder style. */
export async function renderSocialCard({ heading, eyebrow, drawer, promises = DEFAULT_PROMISES }: CardOptions) {
  const domain = new URL(siteUrl).host;
  const title = keepUnits(heading);
  const fonts = await loadFonts();
  // Never undefined: Satori crashes on `fontFamily: undefined` ("reading 'split'").
  // An unknown name falls back to the built-in font instead.
  const heavy = fonts.some((f) => f.name === "Archivo") ? "Archivo" : "sans-serif";
  const type = fonts.some((f) => f.name === "Courier Prime") ? "Courier Prime" : "monospace";
  const tabColor = drawer === "pdf" ? PDF_BLUE : drawer === "image" ? IMAGE_GREEN : INK;
  const headingSize = fitHeading(title);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          background: PAPER,
          color: INK,
          fontFamily: heavy,
          borderTop: `14px solid ${INK}`,
        }}
      >
        {/* Masthead: brand on the left, address on the right. */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "34px 64px 0",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            <img src={LOGO_MARK_DATA_URI} width={54} height={54} />
            <div style={{ display: "flex", fontSize: 38, fontWeight: 900, letterSpacing: -1 }}>{siteName}</div>
          </div>
          <div style={{ display: "flex", fontFamily: type, fontWeight: 700, fontSize: 24, color: INK_2 }}>{domain}</div>
        </div>

        <div style={{ display: "flex", flex: 1, padding: "0 50px 0 64px" }}>
          {/* Message column. */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              width: HEADING_WIDTH,
              paddingBottom: 18,
            }}
          >
            {eyebrow ? (
              <div style={{ display: "flex", marginBottom: 18 }}>
                <div
                  style={{
                    display: "flex",
                    padding: "6px 16px",
                    background: tabColor,
                    color: "#ffffff",
                    borderRadius: 8,
                    fontFamily: type,
                    fontWeight: 700,
                    fontSize: 22,
                    letterSpacing: 2,
                  }}
                >
                  {eyebrow}
                </div>
              </div>
            ) : null}

            <div
              style={{
                display: "flex",
                fontSize: headingSize,
                fontWeight: 900,
                lineHeight: 1.0,
                letterSpacing: -2.5,
              }}
            >
              {title}
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", columnGap: 30, rowGap: 12, marginTop: 34 }}>
              {promises.map((p) => (
                <div
                  key={p}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    fontFamily: type,
                    fontWeight: 700,
                    fontSize: 23,
                    letterSpacing: 1,
                    color: INK,
                  }}
                >
                  <Diamond />
                  {p}
                </div>
              ))}
            </div>
          </div>

          {/* Illustration column. */}
          <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "flex-end", paddingBottom: 26 }}>
            <FolderArt type={type} />
          </div>
        </div>
      </div>
    ),
    { ...OG_SIZE, fonts: fonts.length ? fonts : undefined },
  );
}

/** Square icon: the logo mark on paper. */
export function renderMarkIcon(size: number) {
  const inner = Math.round(size * 0.78);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: PAPER,
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
        <img src={LOGO_MARK_DATA_URI} width={inner} height={inner} />
      </div>
    ),
    { width: size, height: size },
  );
}
