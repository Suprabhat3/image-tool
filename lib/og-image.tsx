/**
 * Shared artwork for generated social images and icons (next/og ImageResponse).
 * Markup here must stay within what Satori supports: flexbox only, every
 * element with more than one child sets display:flex, no CSS variables.
 *
 * Stamp & Folder palette, kept in sync with app/globals.css by hand because
 * ImageResponse can't read CSS custom properties.
 */
import { ImageResponse } from "next/og";
import { siteName } from "@/lib/seo";

export const OG_SIZE = { width: 1200, height: 630 };

const PAPER = "#f7f3ea";
const CARD = "#fffdf8";
const INK = "#1d1c1a";
const INK_2 = "#45423b";
const RULE = "#ddd5c3";
const MANILA = "#e6c987";
const MANILA_DEEP = "#d4ad5f";
const IMAGE_GREEN = "#2e6b47";
const PDF_BLUE = "#24508f";
const STAMP_RED = "#b3362b";

/** Same geometry as LogoMark in components/ui/Logo.tsx and app/icon.svg. */
export const LOGO_MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M3 9.5a2 2 0 0 1 2-2h6.2l2.2 2.4H27a2 2 0 0 1 2 2V25a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#d4ad5f"/><rect x="6" y="4" width="9" height="5" rx="1.4" fill="#2e6b47"/><rect x="16.5" y="5.5" width="9" height="5" rx="1.4" fill="#24508f"/><path d="M3 13a2 2 0 0 1 2-2h22a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="#e6c987"/><path d="M9 17.5h14M9 21.5h9" stroke="#4f3b18" stroke-width="1.8" stroke-linecap="round"/></svg>`;

export const LOGO_MARK_DATA_URI = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(LOGO_MARK_SVG)}`;

type FontEntry = { name: string; data: ArrayBuffer; weight: 400 | 700 | 900; style: "normal" };

/**
 * Loads a subset of a Google font as TTF for Satori. Returns null when the
 * network is unavailable, so images still render with the built-in font.
 */
async function loadGoogleFont(family: string, weight: number, text: string): Promise<ArrayBuffer | null> {
  try {
    const url = `https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}:wght@${weight}&text=${encodeURIComponent(text)}`;
    const css = await (await fetch(url, { signal: AbortSignal.timeout(5000) })).text();
    const match = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/);
    if (!match) return null;
    const res = await fetch(match[1], { signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function loadFonts(heavyText: string, typeText: string): Promise<FontEntry[]> {
  const [archivo, courier] = await Promise.all([
    loadGoogleFont("Archivo", 900, heavyText),
    loadGoogleFont("Courier Prime", 700, typeText),
  ]);
  const fonts: FontEntry[] = [];
  if (archivo) fonts.push({ name: "Archivo", data: archivo, weight: 900, style: "normal" });
  if (courier) fonts.push({ name: "Courier Prime", data: courier, weight: 700, style: "normal" });
  return fonts;
}

const STAMP_TOP = "DONE";
const STAMP_BOTTOM = "NEVER LEFT THIS DEVICE";

interface CardOptions {
  /** Big heading. */
  heading: string;
  /** Small label above the heading, in typewriter type (e.g. "PDF TOOLS"). */
  eyebrow?: string;
  /** Tab colour for the eyebrow. */
  drawer?: "image" | "pdf";
  /** Line under the heading. */
  subline?: string;
}

/** 1200×630 social card in the Stamp & Folder style. */
export async function renderSocialCard({ heading, eyebrow, drawer, subline }: CardOptions) {
  const sub = subline ?? "Free. No sign-up. Your files stay on your device.";
  const fonts = await loadFonts(
    `${siteName}${heading}`,
    `${eyebrow ?? ""}${sub}${STAMP_TOP}${STAMP_BOTTOM}·`,
  );
  const heavy = fonts.some((f) => f.name === "Archivo") ? "Archivo" : undefined;
  const type = fonts.some((f) => f.name === "Courier Prime") ? "Courier Prime" : undefined;
  const tabColor = drawer === "pdf" ? PDF_BLUE : drawer === "image" ? IMAGE_GREEN : INK;
  const headingSize = heading.length > 44 ? 64 : heading.length > 28 ? 76 : 88;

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
          position: "relative",
          fontFamily: heavy,
        }}
      >
        {/* Card-stock sheet with a ruled top line. */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            margin: "48px 56px 0",
            padding: "40px 48px",
            height: 430,
            background: CARD,
            border: `2px solid ${RULE}`,
            borderRadius: 16,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
            <img src={LOGO_MARK_DATA_URI} width={64} height={64} />
            <div style={{ fontSize: 44, fontWeight: 900, letterSpacing: -1 }}>{siteName}</div>
          </div>

          {eyebrow ? (
            <div style={{ display: "flex", marginTop: 34 }}>
              <div
                style={{
                  display: "flex",
                  padding: "6px 16px",
                  background: tabColor,
                  color: "#ffffff",
                  borderRadius: "8px 8px 0 0",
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
              marginTop: eyebrow ? 14 : 40,
              maxWidth: 660,
              fontSize: headingSize,
              fontWeight: 900,
              lineHeight: 1.02,
              letterSpacing: -2,
            }}
          >
            {heading}
          </div>

          <div style={{ display: "flex", marginTop: "auto", fontFamily: type, fontWeight: 700, fontSize: 26, color: INK_2 }}>
            {sub}
          </div>
        </div>

        {/* Manila folder edge along the bottom, with drawer tabs. */}
        <div style={{ display: "flex", position: "absolute", left: 0, right: 0, bottom: 0, height: 120 }}>
          <div style={{ position: "absolute", left: 120, bottom: 92, width: 170, height: 34, background: IMAGE_GREEN, borderRadius: "10px 10px 0 0" }} />
          <div style={{ position: "absolute", left: 310, bottom: 92, width: 170, height: 34, background: PDF_BLUE, borderRadius: "10px 10px 0 0" }} />
          <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 96, background: MANILA, borderTop: `4px solid ${MANILA_DEEP}` }} />
        </div>

        {/* Rubber stamp. */}
        <div
          style={{
            position: "absolute",
            right: 70,
            top: 190,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "14px 26px",
            border: `7px solid ${STAMP_RED}`,
            borderRadius: 14,
            color: STAMP_RED,
            fontFamily: type,
            fontWeight: 700,
            transform: "rotate(-9deg)",
            background: "rgba(247, 243, 234, 0.85)",
          }}
        >
          <div style={{ display: "flex", fontSize: 64, letterSpacing: 8, lineHeight: 1 }}>{STAMP_TOP}</div>
          <div style={{ display: "flex", marginTop: 8, fontSize: 20, letterSpacing: 2 }}>{STAMP_BOTTOM}</div>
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
