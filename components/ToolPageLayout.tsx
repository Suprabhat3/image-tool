import React from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2 } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import RelatedTools from "@/components/RelatedTools";
import JsonLd from "@/components/JsonLd";
import { getTool, type ToolFaq } from "@/lib/tools-config";
import {
  softwareApplicationLd,
  faqPageLd,
  breadcrumbLd,
  toolBreadcrumbs,
} from "@/lib/seo";

interface ToolPageLayoutProps {
  /** Registry href of the tool, e.g. "/pdf-merge". */
  href: string;
  children: React.ReactNode;
  maxWidth?: "2xl" | "4xl" | "7xl";
}

export function FaqSection({ faqs, title = "Frequently asked questions" }: { faqs: ToolFaq[]; title?: string }) {
  return (
    <section className="w-full max-w-3xl mx-auto space-y-4">
      <h2 className="text-lg sm:text-xl font-bold text-foreground px-1">{title}</h2>
      <div className="space-y-3">
        {faqs.map((faq) => (
          <details
            key={faq.q}
            className="group bg-white/50 backdrop-blur-xl border border-white/50 rounded-2xl shadow-sm open:shadow-md transition-shadow"
          >
            <summary className="cursor-pointer list-none px-5 py-4 font-semibold text-sm sm:text-base text-foreground flex items-center justify-between gap-3">
              {faq.q}
              <span className="text-primary transition-transform group-open:rotate-90">
                <ArrowRight className="w-4 h-4" />
              </span>
            </summary>
            <p className="px-5 pb-5 text-sm text-secondary-foreground leading-relaxed">{faq.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export default function ToolPageLayout({ href, children, maxWidth = "7xl" }: ToolPageLayoutProps) {
  const tool = getTool(href);
  if (!tool) throw new Error(`Unknown tool href: ${href}`);

  const Icon = tool.icon;
  const maxW = { "2xl": "max-w-2xl", "4xl": "max-w-4xl", "7xl": "max-w-7xl" }[maxWidth];
  const breadcrumbs = toolBreadcrumbs(tool);
  const crossCategory =
    tool.category === "image"
      ? { href: "/pdf-tools", label: "PDF Tools", blurb: "Merge, split, compress & convert PDFs" }
      : { href: "/image-tools", label: "Image Tools", blurb: "Compress, convert & batch process images" };

  return (
    <main className="min-h-screen bg-background relative overflow-hidden flex flex-col font-sans">
      <JsonLd data={[softwareApplicationLd(tool), faqPageLd(tool.faqs), breadcrumbLd(breadcrumbs)]} />

      <div className="absolute inset-0 bg-grid-pattern pointer-events-none z-0" />
      <div className="absolute top-[-10%] left-[-10%] w-150 h-150 bg-primary/20 rounded-full mix-blend-multiply filter blur-[120px] animate-blob z-0" />
      <div className="absolute top-[20%] right-[-10%] w-125 h-125 bg-emerald-200/50 rounded-full mix-blend-multiply filter blur-[120px] animate-blob animation-delay-2000 z-0" />

      <SiteNav />

      <div className={`relative z-10 w-full ${maxW} mx-auto px-4 flex flex-col gap-8 sm:gap-12 flex-1 items-center pt-4 pb-12 sm:pt-6 sm:pb-16`}>
        <Breadcrumbs items={breadcrumbs} />

        <header className="text-center space-y-3 sm:space-y-4 max-w-2xl mx-auto animate-fade-in-up">
          <div className="inline-flex items-center justify-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-primary/5 rounded-full border border-primary/20 text-xs sm:text-sm font-bold text-primary shadow-sm backdrop-blur-sm">
            <Icon className="w-3 h-3 sm:w-4 sm:h-4" /> {tool.badge}
          </div>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-foreground">{tool.seoTitle.split("—")[0].trim()}</h1>
          <p className="text-sm sm:text-base text-secondary-foreground">{tool.longDescription}</p>
        </header>

        <div className="w-full">{children}</div>

        <section className="w-full max-w-3xl mx-auto space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-foreground px-1">How it works</h2>
          <ol className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {tool.howTo.map((step, i) => (
              <li key={step} className="flex items-start gap-3 p-4 bg-white/40 backdrop-blur-xl border border-white/50 rounded-2xl">
                <span className="w-7 h-7 shrink-0 rounded-full bg-primary/10 text-primary font-bold text-sm flex items-center justify-center">
                  {i + 1}
                </span>
                <p className="text-sm text-secondary-foreground leading-relaxed">{step}</p>
              </li>
            ))}
          </ol>
          <p className="flex items-center gap-2 text-xs sm:text-sm text-secondary-foreground/80 px-1">
            <CheckCircle2 className="w-4 h-4 text-primary" /> 100% free, no sign-up — files are processed on your device and never uploaded.
          </p>
        </section>

        <FaqSection faqs={tool.faqs} />

        <RelatedTools href={tool.href} />

        <Link
          href={crossCategory.href}
          className="group w-full max-w-3xl mx-auto p-5 bg-white/40 backdrop-blur-xl border border-white/50 rounded-2xl hover:bg-white/60 transition-all flex items-center justify-between"
        >
          <div>
            <p className="font-bold text-foreground">Explore {crossCategory.label}</p>
            <p className="text-sm text-secondary-foreground">{crossCategory.blurb}</p>
          </div>
          <ArrowRight className="w-5 h-5 text-primary group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>

      <SiteFooter />
    </main>
  );
}
