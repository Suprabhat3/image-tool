import type { MetadataRoute } from "next";
import { allTools, categoryPages } from "@/lib/tools-config";
import { allIntents } from "@/lib/intents";
import { absoluteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const home: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified, changeFrequency: "weekly", priority: 1 },
  ];

  // Hubs: /tools, /image-tools, /pdf-tools.
  const hubs: MetadataRoute.Sitemap = categoryPages.map((page) => ({
    url: absoluteUrl(page.href),
    lastModified,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  const tools: MetadataRoute.Sitemap = allTools.map((tool) => ({
    url: absoluteUrl(tool.href),
    lastModified,
    changeFrequency: "monthly",
    priority: 0.9,
  }));

  // Intent landing pages (app/[intent]).
  const intents: MetadataRoute.Sitemap = allIntents.map((intent) => ({
    url: absoluteUrl(`/${intent.slug}`),
    lastModified,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const misc: MetadataRoute.Sitemap = ["/features", "/faq", "/privacy", "/terms"].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
    changeFrequency: "yearly",
    priority: 0.4,
  }));

  return [...home, ...hubs, ...tools, ...intents, ...misc];
}
