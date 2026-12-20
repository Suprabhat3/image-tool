import type { Metadata } from "next";
import {
  getTool,
  getCategoryPage,
  type ToolCard,
  type ToolFaq,
  type CategoryPageInfo,
} from "@/lib/tools-config";
import { getIntent, type Intent } from "@/lib/intents";
import { siteName } from "@/lib/brand";

const rawSiteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  process.env.NEXT_PUBLIC_APP_URL ||
  "https://nothinguploaded.site";

export const siteUrl = rawSiteUrl.startsWith("http")
  ? rawSiteUrl
  : `https://${rawSiteUrl}`;

/** The brand name lives in lib/brand.ts (a rename is a one-line change there); re-exported for existing imports. */
export { siteName };

const defaultOgImage = {
  url: "/nothinguploaded-print-shop.jpg",
  width: 1200,
  height: 630,
  alt: "nothinguploaded.site — A whole print shop. Inside your browser. Free image & PDF tools. A miniature paper press sits inside a folder.",
};

export function absoluteUrl(path: string): string {
  return `${siteUrl}${path === "/" ? "" : path}`;
}

function pageMetadata({
  title,
  description,
  keywords,
  path,
  ogImage = defaultOgImage,
}: {
  title: string;
  description: string;
  keywords: string[];
  path: string;
  ogImage?: { url: string; width: number; height: number; alt: string };
}): Metadata {
  const url = absoluteUrl(path);
  return {
    title,
    description,
    keywords,
    alternates: { canonical: url },
    // Nested openGraph/twitter objects replace the parent's entirely, so the
    // image is set explicitly on every page rather than inherited.
    openGraph: {
      type: "website",
      url,
      title: `${title} | ${siteName}`,
      description,
      siteName,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | ${siteName}`,
      description,
      images: [ogImage],
    },
  };
}

export function buildToolMetadata(href: string): Metadata {
  const tool = getTool(href);
  if (!tool) throw new Error(`Unknown tool href: ${href}`);
  return pageMetadata({
    title: tool.seoTitle,
    description: tool.seoDescription,
    keywords: tool.keywords,
    path: tool.href,
  });
}

export function buildCategoryMetadata(href: string): Metadata {
  const page = getCategoryPage(href);
  if (!page) throw new Error(`Unknown category href: ${href}`);
  return pageMetadata({
    title: page.seoTitle,
    description: page.seoDescription,
    keywords: page.keywords,
    path: page.href,
  });
}

export function buildPageMetadata(input: {
  title: string;
  description: string;
  keywords?: string[];
  path: string;
}): Metadata {
  return pageMetadata({ keywords: [], ...input });
}

/** Metadata for an intent landing page (app/[intent]/page.tsx). */
export function buildIntentMetadata(slugOrIntent: string | Intent): Metadata {
  const intent = typeof slugOrIntent === "string" ? getIntent(slugOrIntent) : slugOrIntent;
  if (!intent) throw new Error(`Unknown intent: ${String(slugOrIntent)}`);
  return pageMetadata({
    title: intent.title,
    description: intent.description,
    keywords: intent.keywords,
    path: `/${intent.slug}`,
    ogImage: { url: `/${intent.slug}/opengraph-image`, width: 1200, height: 630, alt: intent.h1 },
  });
}

// ---------------------------------------------------------------------------
// JSON-LD builders (schema.org)
// ---------------------------------------------------------------------------

export interface BreadcrumbItem {
  name: string;
  href: string;
}

export function webSiteLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: siteName,
    url: siteUrl,
    description:
      "Free online image and PDF tools that run 100% in your browser. No uploads, no sign-up, complete privacy.",
    publisher: {
      "@type": "Person",
      name: "Suprabhat",
      url: "https://suprabhat.site",
    },
  };
}

export function softwareApplicationLd(tool: ToolCard) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.seoTitle,
    url: absoluteUrl(tool.href),
    description: tool.seoDescription,
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (browser-based)",
    browserRequirements: "Requires a modern web browser with JavaScript",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}

export function faqPageLd(faqs: ToolFaq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.q,
      acceptedAnswer: { "@type": "Answer", text: f.a },
    })),
  };
}

export function breadcrumbLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.href),
    })),
  };
}

export function collectionPageLd(page: CategoryPageInfo, tools: ToolCard[]) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: page.seoTitle,
    url: absoluteUrl(page.href),
    description: page.seoDescription,
    mainEntity: {
      "@type": "ItemList",
      itemListElement: tools.map((tool, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: tool.title,
        url: absoluteUrl(tool.href),
      })),
    },
  };
}

/** WebApplication for an intent page: the embedded tool, framed by the intent. */
export function intentApplicationLd(intent: Intent) {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: intent.h1,
    url: absoluteUrl(`/${intent.slug}`),
    description: intent.description,
    applicationCategory: intent.drawer === "image" ? "MultimediaApplication" : "UtilitiesApplication",
    operatingSystem: "Any (browser-based)",
    browserRequirements: "Requires a modern web browser with JavaScript",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  };
}

export function howToLd(name: string, steps: string[], path: string) {
  return {
    "@context": "https://schema.org",
    "@type": "HowTo",
    name,
    url: absoluteUrl(path),
    tool: { "@type": "HowToTool", name: `${siteName} (runs in your browser)` },
    step: steps.map((text, i) => ({
      "@type": "HowToStep",
      position: i + 1,
      text,
    })),
  };
}

/** Breadcrumb trail for an intent page: Home › Image/PDF tools › Intent. */
export function intentBreadcrumbs(intent: Intent): BreadcrumbItem[] {
  return [
    { name: "Home", href: "/" },
    intent.drawer === "image"
      ? { name: "Image Tools", href: "/image-tools" }
      : { name: "PDF Tools", href: "/pdf-tools" },
    { name: intent.h1, href: `/${intent.slug}` },
  ];
}

/** Breadcrumb trail for a tool page: Home › Category › Tool. */
export function toolBreadcrumbs(tool: ToolCard): BreadcrumbItem[] {
  const categoryHref = tool.category === "image" ? "/image-tools" : "/pdf-tools";
  const categoryLabel = tool.category === "image" ? "Image Tools" : "PDF Tools";
  return [
    { name: "Home", href: "/" },
    { name: categoryLabel, href: categoryHref },
    { name: tool.title, href: tool.href },
  ];
}
