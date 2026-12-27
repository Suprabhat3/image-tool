import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { FaqSection } from "@/components/ToolPageLayout";
import FolderStack from "@/components/site/FolderStack";
import DropRouter from "@/components/site/DropRouter";
import FileCabinet from "@/components/site/FileCabinet";
import { DRAWERS, type DrawerKey } from "@/components/site/catalog";
import { cn } from "@/lib/cn";
import { allTools, getCategoryPage } from "@/lib/tools-config";
import { collectionPageLd, breadcrumbLd, faqPageLd } from "@/lib/seo";
import type { AcceptKind } from "@/utils/files";

type HubKey = DrawerKey | "all";

const T = (href: string, label: string) => (
  <Link href={href} className="font-semibold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
    {label}
  </Link>
);

/** Indexable copy for each hub: one lede above the drop area, more below the cabinet. */
const HUBS: Record<
  HubKey,
  {
    href: string;
    crumb: string;
    h1: string;
    lede: string;
    tab: string;
    tone: "image" | "pdf" | "neutral";
    backTabs: { label: string; tone: "image" | "pdf" | "neutral" }[];
    accept: AcceptKind[];
    dropHint: string;
    drawers: DrawerKey[];
    cabinetHeading: string;
    aboutHeading: string;
    about: React.ReactNode[];
    faqTitle: string;
    cross: { href: string; label: string; blurb: string }[];
  }
> = {
  image: {
    href: "/image-tools",
    crumb: "Image Tools",
    h1: "Free image tools",
    lede:
      "Compress, resize, crop and convert photos without uploading them. These free online image tools work inside your browser, so a picture for a job application, an ID form or a website never leaves your phone or computer.",
    tab: "Image",
    tone: "image",
    backTabs: [
      { label: "PDF", tone: "pdf" },
      { label: "Any", tone: "neutral" },
    ],
    accept: ["image"],
    dropHint: "JPG, PNG, WebP, GIF or iPhone (HEIC) photos. One or many.",
    drawers: ["image"],
    cabinetHeading: "Every image tool",
    aboutHeading: "What you can do with your images",
    about: [
      <>
        The {T("/image-editor", "Image Editor")} shrinks a photo to fit an upload limit, crops it, or changes its
        width and height, with a before-and-after preview so you can see the quality before you download. To do
        the same to many pictures at once, {T("/batch-process", "Batch Processing")} applies one set of settings to
        the whole lot and saves them together as a ZIP file.
      </>,
      <>
        The {T("/format-converter", "Format Converter")} changes images between JPG, PNG and WebP: WebP for a faster
        website, JPG or PNG when a form or older program won’t accept anything else. The{" "}
        {T("/compare", "Compare Slider")} puts two versions side by side so you can check what compression changed.
        Photos from an iPhone in HEIC format are converted automatically when you open them.
      </>,
      <>
        Need a document rather than a picture? {T("/pdf-converter", "Images to PDF")} puts photos or scans into one
        PDF in the order you choose, and {T("/scan-to-pdf", "Scan to PDF")} uses your phone’s camera. Every image tool
        is free, needs no account and adds no watermark.
      </>,
    ],
    faqTitle: "Image tools: questions people ask",
    cross: [
      { href: "/pdf-tools", label: "PDF tools", blurb: DRAWERS.pdf.blurb },
      { href: "/tools", label: "All tools", blurb: "Every image and PDF tool on one page." },
    ],
  },
  pdf: {
    href: "/pdf-tools",
    crumb: "PDF Tools",
    h1: "Free PDF tools",
    lede:
      "Sign, merge, split, compress, rotate and number PDF pages, add or remove a password, save pages as images, or convert Word, Excel, PowerPoint and images to PDF. Every PDF tool here works inside your browser, so contracts, bank statements and ID documents are never uploaded.",
    tab: "PDF",
    tone: "pdf",
    backTabs: [
      { label: "Image", tone: "image" },
      { label: "Any", tone: "neutral" },
    ],
    accept: ["pdf", "word", "excel", "powerpoint", "html", "markdown", "image"],
    dropHint: "PDFs, or Word, Excel, PowerPoint, HTML, Markdown and image files to turn into a PDF.",
    drawers: ["pdf"],
    cabinetHeading: "Every PDF tool",
    aboutHeading: "What you can do with your PDFs",
    about: [
      <>
        {T("/pdf-merge", "Merge PDFs")} joins several files into one, in the order you choose.{" "}
        {T("/pdf-split", "Split PDF")} pulls out just the pages you need. {T("/pdf-compress", "Compress PDF")} makes a
        file small enough for an email attachment or an upload portal. {T("/pdf-rotate", "Rotate & Reorder")} fixes
        sideways scans, moves pages and removes the ones you don’t want, and{" "}
        {T("/pdf-page-numbers", "Page Numbers")} adds numbering to a finished document. {T("/sign-pdf", "Sign PDF")} puts
        your signature and the date on a page, without printing it. {T("/protect-pdf", "Protect PDF")} adds a password before
        you send something private, and {T("/unlock-pdf", "Unlock PDF")} removes one you know.
      </>,
      <>
        To make a PDF from something else, use {T("/docs-to-pdf", "Word to PDF")}, {T("/excel-to-pdf", "Excel to PDF")},{" "}
        {T("/ppt-to-pdf", "PowerPoint to PDF")}, {T("/html-to-pdf", "HTML to PDF")} or{" "}
        {T("/markdown-to-pdf", "Markdown to PDF")}. {T("/pdf-converter", "Images to PDF")} combines photos into one
        document and {T("/scan-to-pdf", "Scan to PDF")} turns paper pages into a PDF with your camera. To go the other
        way, {T("/pdf-to-word", "PDF to Word")} turns the text of a PDF into an editable .docx file, and{" "}
        {T("/pdf-to-jpg", "PDF to JPG")} saves its pages as pictures.
      </>,
      <>
        All of these PDF tools are free, with no account, no watermark and no daily limit. Because the work happens on
        your own device, they suit paperwork you would rather not hand to a stranger’s server.
      </>,
    ],
    faqTitle: "PDF tools: questions people ask",
    cross: [
      { href: "/image-tools", label: "Image tools", blurb: DRAWERS.image.blurb },
      { href: "/tools", label: "All tools", blurb: "Every image and PDF tool on one page." },
    ],
  },
  all: {
    href: "/tools",
    crumb: "All Tools",
    h1: "All image and PDF tools",
    lede:
      "Every tool on one page: compress and convert images, merge, split and compress PDFs, and turn Office files into PDF. They all work inside your browser, so nothing you open is uploaded, stored or charged for.",
    tab: "Any file",
    tone: "neutral",
    backTabs: [
      { label: "PDF", tone: "pdf" },
      { label: "Image", tone: "image" },
    ],
    accept: ["any"],
    dropHint: "Images, PDFs, Word, Excel, PowerPoint, HTML or Markdown. We’ll show the tools that fit.",
    drawers: ["image", "pdf"],
    cabinetHeading: "Every tool, in its drawer",
    aboutHeading: "How these tools work",
    about: [
      <>
        Each tool is a small program that runs in your browser tab. When you choose a file, your browser reads it from
        your device, the tool does its work there, and the result is saved straight to your downloads. That is why
        there are no upload waits, no accounts and no limits on how often you use them.
      </>,
      <>
        The {T("/image-tools", "image tools")} cover compressing, resizing, cropping and converting photos, one at a
        time or in batches. The {T("/pdf-tools", "PDF tools")} cover merging, splitting, compressing, rotating and
        numbering pages, plus converting Word, Excel, PowerPoint, HTML, Markdown and images to PDF and turning PDFs back
        into Word.
      </>,
    ],
    faqTitle: "Questions people ask",
    cross: [
      { href: "/image-tools", label: "Image tools", blurb: DRAWERS.image.blurb },
      { href: "/pdf-tools", label: "PDF tools", blurb: DRAWERS.pdf.blurb },
    ],
  },
};

const crossTone: Record<string, string> = {
  "/image-tools": "bg-image text-white",
  "/pdf-tools": "bg-pdf text-white",
  "/tools": "bg-manila-deep text-manila-ink",
};

/**
 * A hub is a drawer pulled open: the heading and lede, a working drop area
 * scoped to the drawer, every tool in it as index cards, then the longer
 * explanation, the drawer's FAQ and the way to the other drawers.
 * `children` fills the "popular uses" slot under the drop area.
 */
export default function DrawerHub({ hub, children }: { hub: HubKey; children?: React.ReactNode }) {
  const copy = HUBS[hub];
  const page = getCategoryPage(copy.href)!;
  const tools = hub === "all" ? allTools : DRAWERS[hub].tools;
  const crumbs = [
    { name: "Home", href: "/" },
    { name: copy.crumb, href: copy.href },
  ];

  return (
    <>
      <JsonLd data={[collectionPageLd(page, tools), breadcrumbLd(crumbs), faqPageLd(page.faqs)]} />
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto w-full max-w-6xl px-4 pt-4 sm:px-6 sm:pt-6">
          <Breadcrumbs items={crumbs} />

          <header className="mt-4 max-w-3xl sm:mt-6">
            <h1 className="text-4xl leading-[1.04] font-black text-ink [font-stretch:115%] sm:text-6xl">{copy.h1}</h1>
            <p className="mt-3 max-w-[62ch] text-base text-ink-2 sm:mt-4 sm:text-lg">{copy.lede}</p>
          </header>

          <FolderStack frontTab={copy.tab} frontTone={copy.tone} backTabs={copy.backTabs} className="mt-4 sm:mt-8">
            <DropRouter accept={copy.accept} hint={copy.dropHint} />
          </FolderStack>

          {children && <div className="mt-12 sm:mt-16">{children}</div>}

          <div className="pt-16 sm:pt-24">
            <FileCabinet
              drawers={copy.drawers}
              heading={copy.cabinetHeading}
              headingId="cabinet-heading"
              drawerHeadingLevel="h3"
            />
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-3xl flex-col gap-16 px-4 pt-20 pb-20 sm:px-6 sm:pt-28 sm:pb-28">
          <section aria-labelledby="about-heading">
            <h2 id="about-heading" className="text-2xl font-extrabold text-ink [font-stretch:110%] sm:text-3xl">
              {copy.aboutHeading}
            </h2>
            <div className="mt-4 flex flex-col gap-4 text-ink-2 sm:text-lg">
              {copy.about.map((para, i) => (
                <p key={i} className="max-w-[68ch]">
                  {para}
                </p>
              ))}
            </div>
          </section>

          <FaqSection faqs={page.faqs} title={copy.faqTitle} />

          <section aria-labelledby="cross-heading">
            <h2 id="cross-heading" className="text-2xl font-extrabold text-ink [font-stretch:110%] sm:text-3xl">
              Looking for something else?
            </h2>
            <ul role="list" className="mt-5 grid gap-3 sm:grid-cols-2">
              {copy.cross.map((c) => (
                <li key={c.href}>
                  <Link
                    href={c.href}
                    className="group flex h-full items-center justify-between gap-4 rounded-md border border-rule bg-card p-4 shadow-paper transition-colors hover:border-ink"
                  >
                    <span>
                      <span
                        className={cn(
                          "inline-flex rounded-sm px-2 py-0.5 font-type text-xs font-bold uppercase tracking-wide",
                          crossTone[c.href],
                        )}
                      >
                        {c.label}
                      </span>
                      <span className="mt-1.5 block text-sm text-ink-2">{c.blurb}</span>
                    </span>
                    <ArrowRight aria-hidden className="size-5 shrink-0 text-ink transition-transform group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
