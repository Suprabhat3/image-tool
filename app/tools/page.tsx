import Link from "next/link";
import { LayoutGrid, Sparkles } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import ToolsGrid, { PopularToolsRow } from "@/components/ToolsGrid";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { FaqSection } from "@/components/ToolPageLayout";
import {
  pdfToolCategories,
  imageToolCategories,
  popularTools,
  allTools,
  getCategoryPage,
} from "@/lib/tools-config";
import {
  buildCategoryMetadata,
  collectionPageLd,
  breadcrumbLd,
  faqPageLd,
} from "@/lib/seo";

export const metadata = buildCategoryMetadata("/tools");

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "All Tools", href: "/tools" },
];

export default function ToolsPage() {
  const page = getCategoryPage("/tools")!;

  return (
    <main className="min-h-screen bg-background relative overflow-hidden flex flex-col font-sans">
      <JsonLd data={[collectionPageLd(page, allTools), breadcrumbLd(BREADCRUMBS), faqPageLd(page.faqs)]} />

      <div className="absolute inset-0 bg-grid-pattern pointer-events-none z-0" />
      <div className="absolute top-[-10%] left-[-10%] w-150 h-150 bg-primary/20 rounded-full mix-blend-multiply filter blur-[120px] animate-blob z-0" />

      <SiteNav />

      <div className="relative z-10 w-full max-w-6xl mx-auto px-4 flex flex-col gap-12 flex-1 pt-4 pb-16">
        <Breadcrumbs items={BREADCRUMBS} />

        <header className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 px-4 py-2 bg-primary/5 rounded-full border border-primary/20 text-sm font-bold text-primary">
            <LayoutGrid className="w-4 h-4" /> Tool Hub
          </div>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-foreground">
            Every tool in one place
          </h1>
          <p className="text-secondary-foreground text-base sm:text-lg">{page.intro}</p>
        </header>

        <section>
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-4 h-4 text-primary" />
            <h2 className="text-lg font-bold text-foreground">Popular</h2>
          </div>
          <PopularToolsRow tools={popularTools} />
        </section>

        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-foreground">Image Tools</h2>
            <Link href="/image-tools" className="text-sm font-semibold text-primary hover:underline">View all →</Link>
          </div>
          <ToolsGrid categories={imageToolCategories} columns={2} />
        </section>

        <section>
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-foreground">PDF Tools</h2>
            <Link href="/pdf-tools" className="text-sm font-semibold text-primary hover:underline">View all →</Link>
          </div>
          <ToolsGrid categories={pdfToolCategories} columns={3} />
        </section>

        <FaqSection faqs={page.faqs} />
      </div>

      <SiteFooter />
    </main>
  );
}
