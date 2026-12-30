import type { Metadata, Viewport } from "next";
import { Archivo, Courier_Prime } from "next/font/google";
import "./globals.css";
import Toaster from "@/components/Toaster";
import OfflineManager from "@/components/offline/OfflineManager";
import JsonLd from "@/components/JsonLd";
import { siteName, siteUrl, socialMetadata, webSiteLd } from "@/lib/seo";
import { offlineBannerScript } from "@/lib/offline-keys";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
  display: "swap",
});

const courier = Courier_Prime({
  variable: "--font-courier",
  subsets: ["latin"],
  weight: ["400", "700"],
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: "#1d1c1a",
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  ...socialMetadata,
  title: {
    default: `${siteName} — Free Image & PDF Tools That Never Upload Your Files`,
    template: `%s | ${siteName}`,
  },
  description:
    "Free image and PDF tools that run entirely in your browser: compress, resize, convert, merge, split and more. Your files never leave your device. No sign-up.",
  applicationName: siteName,
  manifest: "/manifest.webmanifest",
  formatDetection: { telephone: false },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // suppressHydrationWarning: the pre-paint script may set data-offline-banner on <html>.
    <html lang="en" className={`${archivo.variable} ${courier.variable}`} suppressHydrationWarning>
      <head>
        {/* Decides before first paint whether to hide the offline banner, so it never pops in or out late. */}
        <script dangerouslySetInnerHTML={{ __html: offlineBannerScript(process.env.NODE_ENV !== "production") }} />
      </head>
      <body className="min-h-dvh bg-paper text-ink font-sans antialiased">
        <a
          href="#main"
          className="sr-only-focusable fixed left-3 top-3 z-200 rounded-md bg-ink px-4 py-2 font-semibold text-white"
        >
          Skip to content
        </a>
        <JsonLd data={webSiteLd()} />
        {children}
        <Toaster />
        <OfflineManager />
      </body>
    </html>
  );
}
