import React from "react";
import Link from "next/link";
import { HelpCircle, ArrowRight } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { FaqSection } from "@/components/ToolPageLayout";
import { buildPageMetadata, faqPageLd, breadcrumbLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "FAQ — How Our Private Image & PDF Tools Work",
  description:
    "Answers to common questions about TinyTools: how in-browser processing works, offline use, supported formats, file limits, and why your files are never uploaded.",
  keywords: [
    "image tool faq",
    "private pdf tools",
    "browser image compression questions",
    "pdf tools faq",
    "client-side file processing",
  ],
  path: "/faq",
});

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "FAQ", href: "/faq" },
];

const FAQ_GROUPS = [
  {
    title: "General",
    faqs: [
      {
        q: "What is TinyTools?",
        a: "TinyTools is a free suite of image and PDF tools — compression, cropping, format conversion, batch processing, PDF merging, splitting, compression, and Office-to-PDF conversion — that runs entirely in your web browser. Nothing is installed and nothing is uploaded.",
      },
      {
        q: "Is everything really free? What's the catch?",
        a: "There is no catch. Because all processing happens on your own device, we have no server costs to recover — so there are no fees, no premium tiers, no daily limits, and no watermarks.",
      },
      {
        q: "Do I need to create an account or install anything?",
        a: "No. Every tool works instantly in any modern browser on desktop and mobile — no account, no email, no browser extension, no app.",
      },
      {
        q: "Can I use the tools offline?",
        a: "Yes. Once a tool page has loaded, the processing engine runs purely in your browser. You can disconnect from Wi-Fi and keep compressing, converting, or merging without interruption.",
      },
      {
        q: "Which browsers and devices are supported?",
        a: "Any modern browser — Chrome, Edge, Firefox, Safari — on Windows, macOS, Linux, Android, and iOS. Camera-based scanning works best on phones with a rear camera.",
      },
    ],
  },
  {
    title: "Privacy & security",
    faqs: [
      {
        q: "Are my files uploaded or saved on a server?",
        a: "Absolutely not. Zero bytes of your files ever leave your device. Processing happens inside your browser's sandbox using your device's own CPU, which makes the tools safe for contracts, IDs, medical documents, and personal photos.",
      },
      {
        q: "How can I verify that nothing is uploaded?",
        a: "Open your browser's developer tools, watch the Network tab while processing a file, and you'll see no file data being transmitted. You can even disconnect from the internet after the page loads and everything keeps working.",
      },
      {
        q: "Do you use cookies or trackers?",
        a: "We don't run invasive ad trackers or scripts that harvest personal data. The site keeps a few small values in your browser's local storage (like whether you've seen a first-time hint) and uses basic, privacy-respecting analytics for anonymous visit counts. See our Privacy page for full details.",
      },
      {
        q: "What happens to my file after I close the tab?",
        a: "It's gone from the tool entirely. Your file only ever existed in the page's memory; closing the tab releases it. The original stays untouched on your device.",
      },
    ],
  },
  {
    title: "Image tools",
    faqs: [
      {
        q: "How does image processing work internally?",
        a: "TinyTools uses modern web APIs — HTML5 Canvas and WebAssembly — so your browser reads, renders, compresses, and re-encodes images purely with your device's local processing power.",
      },
      {
        q: "What image formats are supported?",
        a: "You can load almost any standard image (JPEG, PNG, WebP, GIF, and HEIC on supported devices) and export to highly-optimized JPEG, PNG, or WebP.",
      },
      {
        q: "Does compression ruin image quality?",
        a: "Not necessarily. You control the trade-off with a quality slider or a target output size in KB, and a live before/after preview shows exactly what changed. Most photos shrink 60–90% with no visible difference.",
      },
      {
        q: "Can I compress many images at once?",
        a: "Yes — the Batch Processing tool applies the same compression, resize, or format settings to dozens of images in one go and packages the results as a ZIP download.",
      },
      {
        q: "Why would I convert images to WebP?",
        a: "WebP files are typically 25–35% smaller than JPEG at the same visual quality, which makes websites load faster and saves storage. The Format Converter switches between JPG, PNG, and WebP in one click.",
      },
    ],
  },
  {
    title: "PDF tools",
    faqs: [
      {
        q: "Which file types can I convert to PDF?",
        a: "Word (.docx), Excel (.xlsx), PowerPoint (.pptx), HTML, Markdown, and images (JPG, PNG, WebP). You can also scan paper documents to PDF using your camera.",
      },
      {
        q: "Is there a limit on PDF size or page count?",
        a: "There's no imposed limit — merging, splitting, and compression happen in your browser's memory, so the only constraint is your device. Documents with hundreds of pages work fine on typical hardware.",
      },
      {
        q: "Will merged or compressed PDFs have a watermark?",
        a: "Never. Every export is clean — no watermarks, no branding, no trial stamps.",
      },
      {
        q: "Can I convert a scanned PDF to Word?",
        a: "PDF to Word extracts embedded text and structure. Scanned PDFs that are pure images have no text layer, so those pages can't be converted to editable text — OCR is not currently included.",
      },
      {
        q: "Does formatting survive Word/Excel/PowerPoint conversion?",
        a: "Headings, paragraphs, lists, tables, and slide layouts are preserved for typical documents. Very complex layouts with embedded objects may render slightly differently since conversion happens without Microsoft Office installed.",
      },
    ],
  },
  {
    title: "Troubleshooting",
    faqs: [
      {
        q: "A large file is slow or the tab feels stuck — what can I do?",
        a: "Since processing uses your device's own memory and CPU, very large files depend on your hardware. Close other heavy tabs, or for huge image batches, process them in smaller groups. The page never uploads anything, so speed is purely local.",
      },
      {
        q: "My camera isn't working in Scan to PDF.",
        a: "Check that your browser has camera permission for this site (look for the camera icon in the address bar). On iOS, camera access requires Safari or a browser using Safari's engine.",
      },
      {
        q: "The converted file looks different from the original.",
        a: "Client-side conversion re-renders your document without the original application installed, so unusual fonts or complex embedded objects can shift slightly. For most documents the output is faithful; try adjusting page size or margins where the tool offers them.",
      },
    ],
  },
];

const ALL_FAQS = FAQ_GROUPS.flatMap((g) => g.faqs);

export default function FAQ() {
  return (
    <main className="min-h-screen bg-background relative overflow-hidden flex flex-col font-sans">
      <JsonLd data={[faqPageLd(ALL_FAQS), breadcrumbLd(BREADCRUMBS)]} />

      <div className="absolute inset-0 bg-grid-pattern pointer-events-none z-0"></div>
      <div className="absolute top-[-10%] right-[-10%] w-150 h-150 bg-primary/20 rounded-full mix-blend-multiply filter blur-[120px] animate-blob z-0"></div>

      <SiteNav />

      <div className="relative z-10 w-full max-w-4xl mx-auto px-4 pt-4 pb-16 sm:pb-24 flex flex-col gap-12 sm:gap-16">
        <Breadcrumbs items={BREADCRUMBS} />

        <header className="text-center space-y-4 animate-fade-in-up">
          <div className="inline-flex items-center justify-center p-3 bg-primary/10 rounded-full mb-2">
            <HelpCircle className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-4xl sm:text-6xl font-black tracking-tighter text-foreground">
            Frequently Asked <span className="text-primary">Questions</span>
          </h1>
          <p className="text-lg sm:text-xl text-secondary-foreground max-w-2xl mx-auto font-medium">
            Everything about how the tools work, what they support, and why
            your files stay on your device.
          </p>
        </header>

        <div className="flex flex-col gap-10">
          {FAQ_GROUPS.map((group) => (
            <FaqSection key={group.title} title={group.title} faqs={group.faqs} />
          ))}
        </div>

        <section className="text-center space-y-5 glass-panel p-8 sm:p-10 rounded-3xl border border-white/50 shadow-sm">
          <h2 className="text-2xl font-bold text-foreground">Still curious?</h2>
          <p className="text-secondary-foreground max-w-xl mx-auto">
            The fastest answer is trying a tool yourself — or read how the
            on-device engine works under the hood.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/tools"
              className="inline-flex items-center gap-2 px-6 py-3 bg-primary text-white font-bold rounded-2xl shadow-lg hover:shadow-xl hover:-translate-y-0.5 transition-all"
            >
              Browse All Tools <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/features"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white/60 backdrop-blur-xl border border-white/50 text-foreground font-bold rounded-2xl shadow-sm hover:bg-white/80 transition-all"
            >
              See All Features
            </Link>
          </div>
        </section>
      </div>

      <SiteFooter />
    </main>
  );
}
