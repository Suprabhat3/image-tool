import type { MetadataRoute } from "next";
import { allTools, categoryPages } from "@/lib/tools-config";
import { absoluteUrl } from "@/lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  const home: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), lastModified, changeFrequency: "weekly", priority: 1 },
  ];

  const categories: MetadataRoute.Sitemap = categoryPages.map((page) => ({
    url: absoluteUrl(page.href),
    lastModified,
    changeFrequency: "weekly",
    priority: 0.9,
  }));

  const tools: MetadataRoute.Sitemap = allTools.map((tool) => ({
    url: absoluteUrl(tool.href),
    lastModified,
    changeFrequency: "monthly",
    priority: 0.8,
  }));

  const misc: MetadataRoute.Sitemap = ["/features", "/faq", "/privacy"].map((path) => ({
    url: absoluteUrl(path),
    lastModified,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  return [...home, ...categories, ...tools, ...misc];
}
