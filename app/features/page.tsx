import React from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { ButtonLink } from "@/components/ui/Button";
import { buildPageMetadata, breadcrumbLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Features — Private, On-Device Image & PDF Tools",
  description:
    "What NothingUploaded can do: compress and resize images, convert formats, batch process, merge, split and compress PDFs, and convert Office files to PDF, all on your device with no uploads.",
  keywords: [
    "image tool features",
    "client-side processing",
    "private file tools",
    "no upload pdf tools",
    "batch image compression",
  ],
  path: "/features",
});

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "Features", href: "/features" },
];

const IMAGE_FEATURES = [
  {
    href: "/image-editor",
    title: "Compress to a size limit",
    text: "Set a quality level or a target size in KB, and check the before-and-after preview before you download.",
  },
  {
    href: "/image-editor",
    title: "Crop and resize",
    text: "Free or fixed-ratio cropping and exact pixel sizes, for profile photos, form uploads and websites.",
  },
  {
    href: "/format-converter",
    title: "Change format: JPG, PNG, WebP",
    text: "WebP for smaller web images, or JPG and PNG when something won’t accept anything else.",
  },
  {
    href: "/batch-process",
    title: "Many images at once",
    text: "Apply the same compression, size or format to a whole set and download them as one ZIP file.",
  },
  {
    href: "/compare",
    title: "Compare two versions",
    text: "Drag a slider across two images to see exactly what compression or an edit changed.",
  },
];

const PDF_FEATURES = [
  {
    href: "/sign-pdf",
    title: "Sign PDFs",
    text: "Draw, type or photograph your signature, place it on any page, and add a date or text.",
  },
  {
    href: "/docs-to-pdf",
    title: "Office files to PDF",
    text: "Word, Excel and PowerPoint files to PDF, plus HTML, Markdown and images.",
  },
  {
    href: "/scan-to-pdf",
    title: "Scan with your camera",
    text: "Photograph paper pages with a phone or webcam and save them as one PDF. No scanner app needed.",
  },
  {
    href: "/pdf-merge",
    title: "Merge PDFs",
    text: "Join any number of PDFs into one, in the order you set.",
  },
  {
    href: "/pdf-split",
    title: "Split and extract pages",
    text: "Take out one page, a range, or several ranges, together or as separate files.",
  },
  {
    href: "/pdf-rotate",
    title: "Rotate, reorder, delete pages",
    text: "Fix sideways scans and rearrange pages using thumbnails of the whole document.",
  },
  {
    href: "/pdf-compress",
    title: "Compress PDF",
    text: "Make a PDF small enough for email or an upload portal. Text stays sharp; mostly the images shrink.",
  },
  {
    href: "/pdf-page-numbers",
    title: "Page numbers",
    text: "Add page numbers and choose their position, style and starting page.",
  },
  {
    href: "/protect-pdf",
    title: "Add a password",
    text: "Encrypt a PDF so it only opens with a password you choose. The password never leaves your device.",
  },
  {
    href: "/unlock-pdf",
    title: "Remove a password",
    text: "Save a copy that opens freely, if you know the password. It doesn’t guess or crack passwords.",
  },
  {
    href: "/pdf-to-jpg",
    title: "PDF pages to images",
    text: "Save all pages, or only some, as JPG or PNG in a size for email, screens or printing.",
  },
  {
    href: "/pdf-to-word",
    title: "PDF back to Word",
    text: "Turn the text of a PDF into an editable .docx file. Scanned pages without a text layer can’t be converted.",
  },
];

const COMPARISON = [
  {
    topic: "Where your file is processed",
    here: "On your own device, in the browser tab",
    there: "On the site’s servers, after you upload it",
  },
  {
    topic: "Waiting",
    here: "No upload or download step",
    there: "Upload, wait, then download the result",
  },
  {
    topic: "Account",
    here: "None",
    there: "Often required past a few files",
  },
  {
    topic: "Limits",
    here: "None set by us; very large files depend on your device",
    there: "Daily or size limits are common on free plans",
  },
  {
    topic: "Watermark",
    here: "Never",
    there: "Common on free plans",
  },
];

function FeatureLedger({
  id,
  drawer,
  label,
  hubHref,
  intro,
  items,
}: {
  id: string;
  drawer: "image" | "pdf";
  label: string;
  hubHref: string;
  intro: string;
  items: { href: string; title: string; text: string }[];
}) {
  return (
    <section aria-labelledby={id}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id={id} className="text-2xl font-extrabold text-ink [font-stretch:112%] sm:text-4xl">
            {label}
          </h2>
          <p className="mt-2 max-w-[60ch] text-ink-2">{intro}</p>
        </div>
        <Link href={hubHref} className="target inline-flex items-center font-semibold text-ink underline underline-offset-4">
          See every {drawer === "image" ? "image" : "PDF"} tool
        </Link>
      </div>
      <dl className={`mt-6 border-t-2 ${drawer === "image" ? "border-image" : "border-pdf"}`}>
        {items.map((item) => (
          <div key={item.title} className="grid gap-1 border-b border-rule py-4 sm:grid-cols-[17rem_1fr] sm:gap-8">
            <dt>
              <Link href={item.href} className="font-bold text-ink underline decoration-rule-strong underline-offset-4 hover:decoration-ink">
                {item.title}
              </Link>
            </dt>
            <dd className="text-ink-2">{item.text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function Features() {
  return (
    <>
      <JsonLd data={breadcrumbLd(BREADCRUMBS)} />
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-20 sm:px-6 sm:pt-6 sm:pb-28">
          <Breadcrumbs items={BREADCRUMBS} />

          <header className="mt-6 max-w-3xl">
            <h1 className="text-4xl leading-[1.04] font-black text-ink [font-stretch:115%] sm:text-6xl">
              What these tools can do
            </h1>
            <p className="mt-4 max-w-[60ch] text-base text-ink-2 sm:text-lg">
              One set of image and PDF tools, built around a simple rule: your files are processed on your device and
              never leave it.
            </p>
          </header>

          <section aria-labelledby="rule-heading" className="mt-12 rounded-lg border border-rule bg-card p-5 shadow-paper sm:mt-16 sm:p-8">
            <h2 id="rule-heading" className="text-xl font-extrabold text-ink [font-stretch:110%] sm:text-2xl">
              The one rule every tool follows
            </h2>
            <div className="mt-3 grid gap-4 text-ink-2 md:grid-cols-2 md:gap-8">
              <p>
                Each tool is a small program that runs in your browser tab. It reads the file you choose, does its work
                with your device’s processor and memory, and saves the result to your downloads.
              </p>
              <p>
                There’s no upload step, no account and no copy kept anywhere. The{" "}
                <Link href="/privacy" className="font-semibold text-ink underline underline-offset-4">
                  privacy page
                </Link>{" "}
                explains what does travel over the internet (the page and the tools’ own code) and how to check for
                yourself.
              </p>
            </div>
          </section>

          <div className="mt-16 flex flex-col gap-16 sm:mt-24 sm:gap-24">
            <FeatureLedger
              id="image-heading"
              drawer="image"
              label="Image tools"
              hubHref="/image-tools"
              intro="For photos that need to be smaller, a different size or a different format. iPhone HEIC photos are converted automatically."
              items={IMAGE_FEATURES}
            />
            <FeatureLedger
              id="pdf-heading"
              drawer="pdf"
              label="PDF tools"
              hubHref="/pdf-tools"
              intro="For making PDFs, putting them together, taking them apart and getting them under a size limit."
              items={PDF_FEATURES}
            />

            <section aria-labelledby="compare-heading">
              <h2 id="compare-heading" className="text-2xl font-extrabold text-ink [font-stretch:112%] sm:text-4xl">
                How this differs from upload sites
              </h2>
              <p className="mt-2 max-w-[60ch] text-ink-2">
                Many online file tools work by taking a copy of your file. Here’s what keeping it on your device changes.
              </p>
              <div className="mt-6 overflow-x-auto rounded-md border border-rule bg-card">
                <table className="w-full min-w-[34rem] border-collapse text-left">
                  <caption className="sr-only">NothingUploaded compared with typical upload-based file sites</caption>
                  <thead>
                    <tr className="border-b-2 border-ink">
                      <th scope="col" className="w-1/4 px-4 py-3 text-sm font-semibold text-ink-3">
                        <span className="sr-only">Topic</span>
                      </th>
                      <th scope="col" className="px-4 py-3 font-extrabold text-ink">On this site</th>
                      <th scope="col" className="px-4 py-3 font-extrabold text-ink-2">Typical upload site</th>
                    </tr>
                  </thead>
                  <tbody>
                    {COMPARISON.map((row) => (
                      <tr key={row.topic} className="border-b border-rule last:border-b-0">
                        <th scope="row" className="px-4 py-3 align-top text-sm font-semibold text-ink-2">
                          {row.topic}
                        </th>
                        <td className="px-4 py-3 align-top font-semibold text-ink">{row.here}</td>
                        <td className="px-4 py-3 align-top text-ink-3">{row.there}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section aria-labelledby="start-heading" className="flex flex-col items-start gap-4 border-t-2 border-ink pt-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="start-heading" className="text-2xl font-extrabold text-ink [font-stretch:112%]">
                  Ready when you are
                </h2>
                <p className="mt-1 text-ink-2">Nothing to sign up for or install. Pick a tool and choose a file.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/tools" size="lg">
                  See all tools
                </ButtonLink>
                <ButtonLink href="/faq" variant="secondary" size="lg">
                  Read the FAQ
                </ButtonLink>
              </div>
            </section>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
