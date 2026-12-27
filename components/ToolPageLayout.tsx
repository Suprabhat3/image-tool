import React from "react";
import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import RelatedTools from "@/components/RelatedTools";
import JsonLd from "@/components/JsonLd";
import IntentLinks from "@/components/IntentLinks";
import { getTool, type ToolFaq } from "@/lib/tools-config";
import { softwareApplicationLd, faqPageLd, breadcrumbLd, toolBreadcrumbs } from "@/lib/seo";

interface ToolPageLayoutProps {
  /** Registry href of the tool, e.g. "/pdf-merge". */
  href: string;
  children: React.ReactNode;
  /** Overrides for intent landing pages that embed this tool with a preset. */
  heading?: string;
  lede?: string;
  howTo?: string[];
  faqs?: ToolFaq[];
  /** Extra indexable content rendered after "How it works" (intent pages). */
  extra?: React.ReactNode;
  /** Breadcrumb trail override (intent pages add their own last crumb). */
  breadcrumbs?: { name: string; href: string }[];
  /** Deprecated: layout width is fixed; kept so older pages compile. */
  maxWidth?: string;
  /** Skip default JSON-LD when the caller renders its own. */
  jsonLd?: object[];
}

export function FaqSection({
  faqs,
  title = "Questions people ask",
  id = "faq-heading",
}: {
  faqs: ToolFaq[];
  title?: string;
  /** Heading id; pass a unique one when a page renders more than one FAQ. */
  id?: string;
}) {
  if (!faqs.length) return null;
  return (
    <section aria-labelledby={id} className="w-full">
      <h2 id={id} className="text-2xl font-extrabold text-ink sm:text-3xl font-stretch-110%">
        {title}
      </h2>
      <div className="mt-5 divide-y divide-rule border-y border-rule">
        {faqs.map((faq) => (
          <details key={faq.q} className="group">
            <summary className="target flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-bold text-ink [&::-webkit-details-marker]:hidden">
              {faq.q}
              <ArrowRight aria-hidden className="size-4 shrink-0 text-ink-3 transition-transform group-open:rotate-90" />
            </summary>
            <p className="max-w-[68ch] pb-5 text-ink-2">{faq.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

/** "Popular uses" links shown on each base tool page (not on intent pages). */
const TOOL_INTENT_LINKS: Record<string, { tool?: string; slugs?: string[]; limit?: number }> = {
  "/image-editor": { tool: "/image-editor", limit: 8 },
  "/format-converter": { tool: "/format-converter" },
  "/pdf-converter": { tool: "/pdf-converter" },
  "/pdf-compress": { tool: "/pdf-compress" },
  "/pdf-split": { tool: "/pdf-split" },
  "/pdf-rotate": { tool: "/pdf-rotate" },
  "/sign-pdf": { tool: "/sign-pdf" },
  "/pdf-to-jpg": { tool: "/pdf-to-jpg" },
  "/batch-process": { slugs: ["jpg-to-webp", "compress-image-to-200kb", "resize-image"] },
  "/scan-to-pdf": { slugs: ["heic-to-pdf", "jpg-to-pdf", "compress-scanned-pdf"] },
  "/pdf-merge": { slugs: ["compress-pdf-to-1mb", "delete-pages-from-pdf", "split-pdf-into-pages"] },
};

/**
 * Shell for every tool page (Operate surface): the working tool comes first,
 * directly under a short heading; explanation, FAQs and related tools follow.
 */
export default function ToolPageLayout({
  href,
  children,
  heading,
  lede,
  howTo,
  faqs,
  extra,
  breadcrumbs,
  jsonLd,
}: ToolPageLayoutProps) {
  const tool = getTool(href);
  if (!tool) throw new Error(`Unknown tool href: ${href}`);

  const crumbs = breadcrumbs ?? toolBreadcrumbs(tool);
  const steps = howTo ?? tool.howTo;
  const questions = faqs ?? tool.faqs;
  const cross =
    tool.category === "image"
      ? { href: "/pdf-tools", label: "PDF tools", blurb: "Merge, split, compress and convert PDFs." }
      : { href: "/image-tools", label: "Image tools", blurb: "Compress, resize, crop and convert photos." };

  return (
    <>
      <JsonLd data={jsonLd ?? [softwareApplicationLd(tool), faqPageLd(questions), breadcrumbLd(crumbs)]} />
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto w-full max-w-6xl px-4 pt-4 pb-16 sm:px-6 sm:pt-6">
          <Breadcrumbs items={crumbs} />

          <header className="mt-4 mb-6 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-3xl font-black text-ink sm:text-5xl font-stretch-112%">
                {heading ?? tool.seoTitle.split("—")[0].trim()}
              </h1>
              <p className="mt-3 max-w-[62ch] text-base text-ink-2 sm:text-lg">{lede ?? tool.description}</p>
            </div>
            <p className="flex shrink-0 items-center gap-2 text-sm font-semibold text-ink-2">
              <ShieldCheck aria-hidden className="size-5 text-image" />
              Runs on this device. Nothing is uploaded.
            </p>
          </header>

          {/* The working tool, above the fold. */}
          <div className="w-full">{children}</div>

          <div className="mx-auto mt-20 flex max-w-3xl flex-col gap-16">
            <section aria-labelledby="how-heading">
              <h2 id="how-heading" className="text-2xl font-extrabold text-ink sm:text-3xl font-stretch-110%">
                How it works
              </h2>
              <ol className="mt-5 divide-y divide-rule border-y border-rule">
                {steps.map((step, i) => (
                  <li key={step} className="flex items-baseline gap-4 py-4">
                    <span className="w-6 shrink-0 font-type text-lg font-bold text-ink-3 tabular">{i + 1}</span>
                    <p className="text-ink-2">{step}</p>
                  </li>
                ))}
              </ol>
              {!extra && <p className="mt-6 max-w-[68ch] text-ink-2">{tool.longDescription}</p>}
            </section>

            {extra}

            {!extra && TOOL_INTENT_LINKS[tool.href] && (
              <IntentLinks {...TOOL_INTENT_LINKS[tool.href]} title="Popular uses" />
            )}

            <FaqSection faqs={questions} />

            <RelatedTools href={tool.href} />

            <Link
              href={cross.href}
              className="group flex items-center justify-between gap-4 rounded-lg border border-rule bg-card p-5 transition-colors hover:border-ink"
            >
              <span>
                <span className="block font-bold text-ink">Need {cross.label}?</span>
                <span className="block text-sm text-ink-3">{cross.blurb}</span>
              </span>
              <ArrowRight aria-hidden className="size-5 text-ink transition-transform group-hover:translate-x-1" />
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
