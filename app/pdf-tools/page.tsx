import Link from "next/link";
import { FileText, Image as ImageIcon, ArrowRight, Shield, Zap, Repeat } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import ToolsGrid from "@/components/ToolsGrid";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { FaqSection } from "@/components/ToolPageLayout";
import { pdfToolCategories, pdfTools, getCategoryPage } from "@/lib/tools-config";
import {
  buildCategoryMetadata,
  collectionPageLd,
  breadcrumbLd,
  faqPageLd,
} from "@/lib/seo";

export const metadata = buildCategoryMetadata("/pdf-tools");

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "PDF Tools", href: "/pdf-tools" },
];

export default function PdfToolsPage() {
  const page = getCategoryPage("/pdf-tools")!;

  return (
    <main className="min-h-screen bg-background relative overflow-hidden flex flex-col font-sans">
      <JsonLd data={[collectionPageLd(page, pdfTools), breadcrumbLd(BREADCRUMBS), faqPageLd(page.faqs)]} />

      <div className="absolute inset-0 bg-grid-pattern pointer-events-none z-0" />
      <div className="absolute top-[-10%] left-[-10%] w-150 h-150 bg-primary/20 rounded-full mix-blend-multiply filter blur-[120px] animate-blob z-0" />

      <SiteNav />

      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 flex flex-col gap-10 sm:gap-14 flex-1 pt-4 pb-16">
        <Breadcrumbs items={BREADCRUMBS} />

        <header className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/5 rounded-full border border-primary/20 text-sm font-bold text-primary">
            <FileText className="w-4 h-4" /> PDF Toolkit
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight">Free Online PDF Tools</h1>
          <p className="text-secondary-foreground text-base sm:text-lg leading-relaxed">{page.intro}</p>
        </header>

        <ToolsGrid categories={pdfToolCategories} columns={3} />

        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            { icon: Shield, title: "Safe for sensitive documents", text: "Contracts and paperwork are processed locally — nothing is ever uploaded to a server." },
            { icon: Repeat, title: "Convert anything to PDF", text: "Word, Excel, PowerPoint, HTML, Markdown, images, and camera scans all become PDFs." },
            { icon: Zap, title: "No limits, no watermarks", text: "Merge, split, and compress as many files as you want, completely free." },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="p-5 bg-white/40 backdrop-blur-md rounded-2xl border border-white/50 shadow-sm">
              <Icon className="w-6 h-6 text-primary mb-3" />
              <h2 className="font-bold text-foreground mb-1 text-sm sm:text-base">{title}</h2>
              <p className="text-sm text-secondary-foreground leading-relaxed">{text}</p>
            </div>
          ))}
        </section>

        <FaqSection faqs={page.faqs} title="PDF tools FAQ" />

        <Link
          href="/image-tools"
          className="group p-5 bg-white/40 backdrop-blur-xl border border-white/50 rounded-2xl hover:bg-white/60 transition-all flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center">
              <ImageIcon className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="font-bold text-foreground">Need to shrink photos? Explore Image Tools</p>
              <p className="text-sm text-secondary-foreground">Compress, convert, and batch process images — 100% in your browser.</p>
            </div>
          </div>
          <ArrowRight className="w-5 h-5 text-primary group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>

      <SiteFooter />
    </main>
  );
}
