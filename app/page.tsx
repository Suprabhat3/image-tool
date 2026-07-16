import Link from "next/link";
import {
  Sparkles,
  Zap,
  Shield,
  Image as ImageIcon,
  FileText,
  ArrowRight,
  LayoutGrid,
} from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import JsonLd from "@/components/JsonLd";
import { PopularToolsRow } from "@/components/ToolsGrid";
import { FaqSection } from "@/components/ToolPageLayout";
import {
  popularTools,
  imageTools,
  pdfTools,
  getCategoryPage,
} from "@/lib/tools-config";
import { buildPageMetadata, collectionPageLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Free Online Image & PDF Tools — 100% Private, No Uploads",
  description:
    "Compress images, convert formats, merge and split PDFs, and more, free tools that run entirely in your browser. No uploads, no sign-up, no limits.",
  keywords: [
    "free online tools",
    "image compressor",
    "pdf tools",
    "merge pdf",
    "compress image",
    "no upload tools",
    "private file tools",
  ],
  path: "/",
});

const HOME_FAQS = [
  {
    q: "How can these tools be free with no limits?",
    a: "All processing happens in your browser using your own device's power — there are no servers doing the work, so there are no costs to recover through fees, ads, or limits.",
  },
  {
    q: "Is it safe for confidential files?",
    a: "Yes. Your files are never uploaded anywhere. Contracts, IDs, and personal photos are processed locally and stay on your device the entire time.",
  },
  {
    q: "Do I need to install anything or sign up?",
    a: "No. Every tool works instantly in any modern browser on desktop and mobile — no account, no email, no installation.",
  },
];

function CategoryCard({
  href,
  title,
  description,
  icon: Icon,
  toolCount,
  highlights,
}: {
  href: string;
  title: string;
  description: string;
  icon: typeof ImageIcon;
  toolCount: number;
  highlights: { href: string; title: string }[];
}) {
  return (
    <div className="group relative p-6 sm:p-8 bg-white/50 backdrop-blur-xl border border-white/50 rounded-3xl shadow-sm hover:shadow-xl transition-all flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center">
          <Icon className="w-7 h-7 text-primary" />
        </div>
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground">{title}</h2>
          <p className="text-xs font-semibold text-primary">{toolCount} free tools</p>
        </div>
      </div>
      <p className="text-sm sm:text-base text-secondary-foreground leading-relaxed">{description}</p>
      <div className="flex flex-wrap gap-2">
        {highlights.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="px-3 py-1.5 bg-white/60 border border-primary/10 rounded-full text-xs font-semibold text-secondary-foreground hover:text-primary hover:border-primary/30 transition-colors"
          >
            {t.title}
          </Link>
        ))}
      </div>
      <Link
        href={href}
        className="mt-auto inline-flex items-center gap-2 font-bold text-primary hover:gap-3 transition-all"
      >
        Explore {title} <ArrowRight className="w-4 h-4" />
      </Link>
    </div>
  );
}

export default function Home() {
  const imageCategory = getCategoryPage("/image-tools")!;
  const pdfCategory = getCategoryPage("/pdf-tools")!;

  return (
    <main className="min-h-screen bg-background relative overflow-hidden flex flex-col font-sans">
      <JsonLd
        data={[
          collectionPageLd(imageCategory, imageTools),
          collectionPageLd(pdfCategory, pdfTools),
        ]}
      />

      <div className="absolute inset-0 bg-grid-pattern pointer-events-none z-0"></div>
      <div className="absolute top-[-10%] left-[-10%] w-150 h-150 bg-primary/20 rounded-full mix-blend-multiply filter blur-[120px] animate-blob z-0"></div>
      <div className="absolute top-[20%] right-[-10%] w-125 h-125 bg-emerald-200/50 rounded-full mix-blend-multiply filter blur-[120px] animate-blob animation-delay-2000 z-0"></div>
      <div className="absolute bottom-[-20%] left-[20%] w-150 h-150 bg-teal-100/60 rounded-full mix-blend-multiply filter blur-[120px] animate-blob animation-delay-4000 z-0"></div>

      <SiteNav />

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 flex flex-col gap-12 sm:gap-20 flex-1 items-center pt-8 pb-12 sm:pt-16 sm:pb-24">
        {/* Hero */}
        <header className="text-center space-y-4 sm:space-y-6 max-w-4xl mx-auto animate-fade-in-up">
          <div className="inline-flex items-center justify-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 bg-primary/5 rounded-full border border-primary/20 text-xs sm:text-sm font-bold text-primary shadow-sm mb-2 sm:mb-4 backdrop-blur-sm">
            <Sparkles className="w-3 h-3 sm:w-4 sm:h-4" /> Free forever · No sign-up · No uploads
          </div>

          <h1 className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tighter text-foreground leading-[1.1]">
            Powerful Image & PDF tools,
            <br />
            <span className="bg-linear-to-r from-primary via-emerald-400 to-teal-400 bg-clip-text text-transparent">
              right in your browser.
            </span>
          </h1>

          <p className="text-lg sm:text-2xl text-secondary-foreground max-w-2xl mx-auto font-medium leading-relaxed px-2">
            Compress photos, convert formats, and edit PDFs in seconds, your
            files never leave your device.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/image-editor"
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white font-bold rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
            >
              <ImageIcon className="w-5 h-5" /> Compress an Image
            </Link>
            <Link
              href="/tools"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white/60 backdrop-blur-xl border border-white/50 text-foreground font-bold rounded-2xl shadow-sm hover:bg-white/80 transition-all"
            >
              <LayoutGrid className="w-5 h-5 text-primary" /> Browse All Tools
            </Link>
          </div>
        </header>

        {/* Category cards */}
        <section className="w-full max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 animate-fade-in-up">
          <CategoryCard
            href="/image-tools"
            title="Image Tools"
            description="Compress photos up to 90% smaller, crop and resize, convert between JPG, PNG, and WebP, and process whole batches at once."
            icon={ImageIcon}
            toolCount={imageTools.length}
            highlights={imageTools.slice(0, 4).map(({ href, title }) => ({ href, title }))}
          />
          <CategoryCard
            href="/pdf-tools"
            title="PDF Tools"
            description="Merge, split, rotate, and compress PDFs, or convert Word, Excel, PowerPoint, HTML, Markdown, and images into polished PDF files."
            icon={FileText}
            toolCount={pdfTools.length}
            highlights={pdfTools.slice(0, 4).map(({ href, title }) => ({ href, title }))}
          />
        </section>

        {/* Popular tools */}
        <section className="w-full max-w-5xl mx-auto space-y-5 animate-fade-in-up">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-lg sm:text-xl font-bold text-foreground">Popular tools</h2>
            <Link href="/tools" className="text-sm font-semibold text-primary hover:underline flex items-center gap-1">
              <LayoutGrid className="w-4 h-4" /> Browse all
            </Link>
          </div>
          <PopularToolsRow tools={popularTools} />
        </section>

        {/* Trust bento */}
        <section className="w-full max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 animate-fade-in-up">
          <div className="bg-white/40 backdrop-blur-md rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-white/50 shadow-sm flex items-start gap-4 hover:bg-white/60 transition-colors">
            <div className="bg-primary/10 p-3 rounded-2xl">
              <Zap className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-1">Lightning Fast</h3>
              <p className="text-sm text-secondary-foreground">
                Processes locally on your device without network latency.
              </p>
            </div>
          </div>
          <div className="bg-white/40 backdrop-blur-md rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-white/50 shadow-sm flex items-start gap-4 hover:bg-white/60 transition-colors">
            <div className="bg-primary/10 p-3 rounded-2xl">
              <Shield className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-1">100% Private</h3>
              <p className="text-sm text-secondary-foreground">
                Files never leave your browser. Absolute confidentiality.
              </p>
            </div>
          </div>
          <div className="bg-white/40 backdrop-blur-md rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-white/50 shadow-sm flex items-start gap-4 hover:bg-white/60 transition-colors">
            <div className="bg-primary/10 p-3 rounded-2xl">
              <ImageIcon className="w-6 h-6 text-primary" />
            </div>
            <div>
              <h3 className="font-bold text-foreground mb-1">Every Format Covered</h3>
              <p className="text-sm text-secondary-foreground">
                JPG, PNG, WebP, Word, Excel, PowerPoint, and PDF — all in one place.
              </p>
            </div>
          </div>
        </section>

        <FaqSection faqs={HOME_FAQS} />
      </div>

      <SiteFooter />
    </main>
  );
}
