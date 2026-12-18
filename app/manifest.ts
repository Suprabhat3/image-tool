import type { MetadataRoute } from "next";
import { siteName } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${siteName}: Image & PDF Tools That Never Upload Your Files`,
    short_name: siteName,
    description:
      "Free image and PDF tools that run in your browser: compress, resize, convert, merge and split. Your files never leave your device.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f3ea",
    theme_color: "#1d1c1a",
    categories: ["productivity", "utilities", "photo"],
    icons: [
      // Generated from the brand mark (app/icon.svg, app/apple-icon.tsx).
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png", purpose: "any" },
      // Raster fallbacks for installers that require fixed PNG sizes.
      // TODO: these still show the previous logo; regenerate from app/icon.svg.
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
