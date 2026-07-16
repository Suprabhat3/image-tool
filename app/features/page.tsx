import React from "react";
import Link from "next/link";
import {
  Cpu,
  Shield,
  Zap,
  Image as ImageIcon,
  FileText,
  WifiOff,
  Layers,
  Repeat,
  SlidersHorizontal,
  Crop,
  Gauge,
  FileType,
  Scissors,
  RotateCw,
  Hash,
  FileOutput,
  Camera,
  Check,
  X,
  ArrowRight,
} from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { buildPageMetadata, breadcrumbLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Features — Private, On-Device Image & PDF Processing",
  description:
    "Everything TinyTools can do: smart image compression, format conversion, batch processing, PDF merging, splitting, compression, and Office-to-PDF conversion — all on your device with zero uploads.",
  keywords: [
    "image tool features",
    "client-side processing",
    "private file tools",
    "webassembly image processing",
    "no upload pdf tools",
    "batch image compression",
  ],
  path: "/features",
});

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "Features", href: "/features" },
];

const CORE_FEATURES = [
  {
    icon: Cpu,
    title: "100% Client-Side Engine",
    text: "Modern WebAssembly and HTML5 Canvas APIs handle all decoding, manipulation, and encoding straight from your device's CPU and GPU. There are no servers, no queues, and no waiting for someone else's infrastructure.",
  },
  {
    icon: Shield,
    title: "Zero-Trust Privacy",
    text: "Everything happens inside your browser's sandbox, so we never see your files. Photos, contracts, and IDs are never uploaded anywhere — privacy isn't a policy here, it's physics.",
  },
  {
    icon: Zap,
    title: "Instantaneous Speed",
    text: "No upload progress bars, no download links that expire. By eliminating network transit entirely, even large high-resolution photos and multi-hundred-page PDFs process in seconds on your own hardware.",
  },
  {
    icon: WifiOff,
    title: "Works Offline",
    text: "Once a tool page has loaded, the processing engine lives in your browser. You can disconnect from Wi-Fi entirely and keep compressing, converting, and merging without interruption.",
  },
];

const IMAGE_FEATURES = [
  {
    icon: Gauge,
    href: "/image-editor",
    title: "Smart compression with a target size",
    text: "Set a quality level or aim at a specific output size in KB — the encoder squeezes files 60–90% smaller while a live before/after preview shows exactly what changed.",
  },
  {
    icon: Crop,
    href: "/image-editor",
    title: "Precise crop & resize",
    text: "Freeform or fixed-ratio cropping, pixel-exact resizing, and instant previews — perfect for profile photos, form uploads, and web assets.",
  },
  {
    icon: Repeat,
    href: "/format-converter",
    title: "JPG, PNG & WebP conversion",
    text: "Convert to modern WebP for 25–35% smaller web images, or back to JPG/PNG for maximum compatibility, with quality control on every export.",
  },
  {
    icon: Layers,
    href: "/batch-process",
    title: "Batch processing with ZIP export",
    text: "Drop dozens of images at once, apply the same compression, resize, or format settings to all of them, and download everything as a single ZIP.",
  },
  {
    icon: SlidersHorizontal,
    href: "/compare",
    title: "Before/after quality inspector",
    text: "An interactive comparison slider lets you inspect any two versions pixel by pixel, so you always know what compression really cost you.",
  },
];

const PDF_FEATURES = [
  {
    icon: FileType,
    href: "/docs-to-pdf",
    title: "Office documents to PDF",
    text: "Convert Word (.docx), Excel (.xlsx), and PowerPoint (.pptx) files into clean, shareable PDFs — plus HTML, Markdown, and images.",
  },
  {
    icon: Camera,
    href: "/scan-to-pdf",
    title: "Camera scanning",
    text: "Capture paper documents with your phone or webcam and export multi-page PDF scans without installing a scanner app.",
  },
  {
    icon: Layers,
    href: "/pdf-merge",
    title: "Merge & organize",
    text: "Combine any number of PDFs, drag pages into order, rotate sideways scans, and delete what you don't need — with live thumbnails.",
  },
  {
    icon: Scissors,
    href: "/pdf-split",
    title: "Split & extract pages",
    text: "Pull out single pages, ranges, or several ranges at once, exported together or as separate documents.",
  },
  {
    icon: Zap,
    href: "/pdf-compress",
    title: "PDF compression",
    text: "Shrink oversized PDFs to fit email attachment and portal upload limits while keeping text and vector content sharp.",
  },
  {
    icon: FileOutput,
    href: "/pdf-to-word",
    title: "PDF back to Word",
    text: "Extract text and structure from read-only PDFs into editable .docx files you can open in Word or Google Docs.",
  },
  {
    icon: Hash,
    href: "/pdf-page-numbers",
    title: "Page numbers & headers",
    text: "Stamp professional page numbers, headers, and footers with control over position, format, and starting page.",
  },
  {
    icon: RotateCw,
    href: "/pdf-rotate",
    title: "Rotate & reorder",
    text: "Fix upside-down pages individually and rearrange whole documents with drag-and-drop thumbnails.",
  },
];

const COMPARISON = [
  { us: "Files processed on your device — never uploaded", them: "Files uploaded to their servers and stored temporarily" },
  { us: "Unlimited files, unlimited size, free forever", them: "Daily limits, size caps, and premium paywalls" },
  { us: "No watermarks on anything you export", them: "Watermarks unless you subscribe" },
  { us: "No account, no email, no installation", them: "Sign-up walls and marketing emails" },
  { us: "Works offline after the page loads", them: "Useless without a fast connection" },
];

function FeatureRow({ icon: Icon, href, title, text }: (typeof IMAGE_FEATURES)[number]) {
  return (
    <Link
      href={href}
      className="group flex items-start gap-4 p-5 bg-white/50 backdrop-blur-xl border border-white/50 rounded-2xl shadow-sm hover:shadow-lg hover:bg-white/70 hover:-translate-y-0.5 transition-all"
    >
      <div className="w-11 h-11 bg-primary/10 rounded-xl flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
        <Icon className="w-5 h-5 text-primary" />
      </div>
      <div className="min-w-0">
        <h3 className="font-bold text-foreground text-sm sm:text-base mb-1 flex items-center gap-1.5">
          {title}
          <ArrowRight className="w-3.5 h-3.5 text-primary opacity-0 group-hover:opacity-100 transition-opacity" />
        </h3>
        <p className="text-xs sm:text-sm text-secondary-foreground leading-relaxed">{text}</p>
      </div>
    </Link>
  );
}

export default function Features() {
  return (
    <main className="min-h-screen bg-background relative overflow-hidden flex flex-col font-sans">
      <JsonLd data={breadcrumbLd(BREADCRUMBS)} />

      <div className="absolute inset-0 bg-grid-pattern pointer-events-none z-0"></div>
      <div className="absolute top-[-10%] right-[-10%] w-150 h-150 bg-primary/20 rounded-full mix-blend-multiply filter blur-[120px] animate-blob z-0"></div>
      <div className="absolute bottom-[10%] left-[-10%] w-125 h-125 bg-emerald-200/50 rounded-full mix-blend-multiply filter blur-[120px] animate-blob animation-delay-2000 z-0"></div>

      <SiteNav />

      <div className="relative z-10 w-full max-w-5xl mx-auto px-4 pt-4 pb-16 sm:pb-24 flex flex-col gap-14 sm:gap-20">
        <Breadcrumbs items={BREADCRUMBS} />

        {/* Hero */}
        <header className="text-center space-y-4 animate-fade-in-up">
          <h1 className="text-4xl sm:text-6xl font-black tracking-tighter text-foreground">
            Built for{" "}
            <span className="bg-linear-to-r from-primary via-emerald-400 to-teal-400 bg-clip-text text-transparent p-2">
              Power & Privacy
            </span>
          </h1>
          <p className="text-lg sm:text-xl text-secondary-foreground max-w-2xl mx-auto font-medium">
            One suite for images and PDFs, engineered around a simple rule:
            your files are processed on your device and never leave it.
          </p>
        </header>

        {/* Core engine */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">The on-device engine</h2>
            <p className="text-secondary-foreground">
              Every tool on this site shares the same foundation — a processing engine that runs entirely in your browser.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {CORE_FEATURES.map(({ icon: Icon, title, text }) => (
              <div
                key={title}
                className="glass-panel p-8 rounded-3xl border border-white/50 hover:border-primary/30 transition-all duration-300 shadow-sm hover:shadow-xl"
              >
                <div className="w-14 h-14 bg-primary/10 rounded-2xl flex items-center justify-center mb-6 text-primary">
                  <Icon className="w-8 h-8" />
                </div>
                <h3 className="text-2xl font-bold mb-3 text-foreground">{title}</h3>
                <p className="text-secondary-foreground leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Image toolkit */}
        <section className="space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <ImageIcon className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Image toolkit</h2>
            </div>
            <Link href="/image-tools" className="text-sm font-semibold text-primary hover:underline flex items-center gap-1">
              View all image tools <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {IMAGE_FEATURES.map((feature) => (
              <FeatureRow key={feature.title} {...feature} />
            ))}
          </div>
        </section>

        {/* PDF toolkit */}
        <section className="space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                <FileText className="w-5 h-5 text-primary" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-foreground">PDF toolkit</h2>
            </div>
            <Link href="/pdf-tools" className="text-sm font-semibold text-primary hover:underline flex items-center gap-1">
              View all PDF tools <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {PDF_FEATURES.map((feature) => (
              <FeatureRow key={feature.title} {...feature} />
            ))}
          </div>
        </section>

        {/* Comparison */}
        <section className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Why not a cloud converter?</h2>
            <p className="text-secondary-foreground">
              Most online file tools work by taking your files. Here's what staying on-device changes in practice.
            </p>
          </div>
          <div className="glass-panel rounded-3xl border border-white/50 shadow-sm overflow-hidden">
            <div className="grid grid-cols-2 text-sm font-bold text-foreground border-b border-primary/10">
              <p className="px-5 py-4 bg-primary/5 text-primary">TinyTools</p>
              <p className="px-5 py-4">Typical cloud tools</p>
            </div>
            {COMPARISON.map((row) => (
              <div key={row.us} className="grid grid-cols-2 border-b border-primary/5 last:border-0">
                <p className="px-5 py-4 flex items-start gap-2 text-sm text-secondary-foreground bg-primary/2">
                  <Check className="w-4 h-4 text-primary shrink-0 mt-0.5" /> {row.us}
                </p>
                <p className="px-5 py-4 flex items-start gap-2 text-sm text-secondary-foreground/80">
                  <X className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" /> {row.them}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="text-center space-y-5 glass-panel p-8 sm:p-12 rounded-3xl border border-white/50 shadow-sm">
          <h2 className="text-2xl sm:text-3xl font-bold text-foreground">Try it on a real file</h2>
          <p className="text-secondary-foreground max-w-xl mx-auto">
            No sign-up and nothing to install — pick a tool and drop a file. The first result takes seconds.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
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
              Browse All Tools <ArrowRight className="w-4 h-4 text-primary" />
            </Link>
          </div>
        </section>
      </div>

      <SiteFooter />
    </main>
  );
}
