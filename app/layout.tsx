import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Toaster from "@/components/Toaster";
import JsonLd from "@/components/JsonLd";
import { siteUrl, webSiteLd } from "@/lib/seo";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "TinyTools | Free Online Image & PDF Tools — 100% Private",
    template: "%s | TinyTools",
  },
  description:
    "Free image and PDF tools that run entirely in your browser: compress, convert, crop, merge, split, and more. Zero uploads, absolute privacy.",
  keywords: [
    "image compression",
    "image resizer",
    "pdf tools",
    "merge pdf",
    "compress pdf",
    "client-side processing",
    "privacy image tool",
    "webp converter",
  ],
  authors: [{ name: "Suprabhat" }],
  creator: "Suprabhat",
  manifest: "/manifest.json",
  icons: {
    icon: "/favicon-32x32.png",
    shortcut: "/favicon-16x16.png",
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: siteUrl,
    title: "TinyTools | Free Online Image & PDF Tools",
    description:
      "Compress images, convert formats, and edit PDFs directly in your browser with absolute privacy.",
    siteName: "TinyTools",
    images: [
      {
        url: "/image-logo.png",
        width: 512,
        height: 512,
        alt: "TinyTools Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "TinyTools | Free Online Image & PDF Tools",
    description:
      "Compress images, convert formats, and edit PDFs directly in your browser with absolute privacy.",
    images: ["/image-logo.png"],
    creator: "@suprabhat_3",
  },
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
    <html lang="en">
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <JsonLd data={webSiteLd()} />
        {children}
        <Toaster />
      </body>
    </html>
  );
}
