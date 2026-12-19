import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { ButtonLink } from "@/components/ui/Button";
import { buildPageMetadata, faqPageLd, breadcrumbLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "FAQ — How Our Private Image & PDF Tools Work",
  description:
    "Answers about NothingUploaded: how in-browser processing works, how to check nothing is uploaded, supported formats, file sizes and what to do when something goes wrong.",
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
    id: "general",
    title: "General",
    faqs: [
      {
        q: "What is NothingUploaded?",
        a: "A free set of image and PDF tools: compress, crop, resize and convert images, and merge, split, compress, rotate and convert PDFs. They run in your web browser. Nothing is installed and nothing you open is uploaded.",
      },
      {
        q: "Is it really free? What’s the catch?",
        a: "There’s no paid plan. Your own device does the work, so there are no servers processing files and nothing to charge for. No daily limits and no watermarks.",
      },
      {
        q: "Do I need an account or to install anything?",
        a: "No. Every tool works straight away in any up-to-date browser on a phone, tablet or computer. No account, no email, no app.",
      },
      {
        q: "Can I use the tools offline?",
        a: "Not reliably, so we don’t promise it. Some tools load parts of their own code from our site the moment they need them (for example the PDF reader behind page previews, or the iPhone photo converter). That is code coming to your device. Your files are never sent the other way, online or not.",
      },
      {
        q: "Which browsers and devices work?",
        a: "Current versions of Chrome, Edge, Firefox and Safari on Windows, macOS, Linux, Android and iOS. Scan to PDF works best on a phone with a rear camera.",
      },
    ],
  },
  {
    id: "privacy",
    title: "Privacy and security",
    faqs: [
      {
        q: "Are my files uploaded or saved on a server?",
        a: "No. The file is read by your browser, processed in the page’s memory using your device’s processor, and the result is saved to your downloads. That makes the tools suitable for contracts, IDs, medical letters and personal photos.",
      },
      {
        q: "How can I check that nothing is uploaded?",
        a: "Open your browser’s developer tools (F12 on Windows, ⌘ ⌥ I on a Mac), go to the Network tab, then run a tool. You’ll see the page fetching its own code, but no request carrying your file.",
      },
      {
        q: "Do you use cookies or trackers?",
        a: "No. The site runs no advertising or analytics scripts, sets no cookies of any kind, and stores nothing in your browser’s local storage. Like any website, the server that delivers the pages may keep standard technical logs of page requests.",
      },
      {
        q: "What happens to my file when I close the tab?",
        a: "The tool forgets it. The file only existed in the page’s memory, and closing the tab releases it. Your original file on your device is never changed.",
      },
    ],
  },
  {
    id: "images",
    title: "Image tools",
    faqs: [
      {
        q: "Which image formats can I use?",
        a: "You can open JPG, PNG, WebP, GIF and iPhone HEIC photos (HEIC is converted to JPG automatically). You can save as JPG, PNG or WebP.",
      },
      {
        q: "Will compressing ruin the quality?",
        a: "You choose the trade-off with a quality setting or a target size in KB, and the before-and-after preview shows what changed before you download.",
      },
      {
        q: "Can I compress many images at once?",
        a: "Yes. Batch Processing applies the same compression, size or format to a whole set of images and saves them as one ZIP file.",
      },
      {
        q: "Why would I convert an image to WebP?",
        a: "WebP files are usually smaller than JPG at similar quality, so web pages load faster. If a form or older program won’t accept WebP, convert back to JPG or PNG with the Format Converter.",
      },
    ],
  },
  {
    id: "pdf",
    title: "PDF tools",
    faqs: [
      {
        q: "Which files can I turn into a PDF?",
        a: "Word (.docx), Excel (.xlsx and .csv), PowerPoint (.pptx), HTML, Markdown and images (JPG, PNG, WebP). You can also scan paper pages with your camera.",
      },
      {
        q: "Is there a limit on PDF size or pages?",
        a: "We don’t set one. The work happens in your browser’s memory, so the practical limit is your device. Very long documents may take longer on an older phone.",
      },
      {
        q: "Will my PDFs get a watermark?",
        a: "No. Nothing is added to the files you save.",
      },
      {
        q: "Can I turn a scanned PDF into Word?",
        a: "PDF to Word copies the text that’s stored in the PDF. A scanned page is just a picture with no text stored in it, so it can’t become editable text. Text recognition (OCR) isn’t included.",
      },
      {
        q: "Will my Word, Excel or PowerPoint layout survive?",
        a: "Yes, closely. Pages, sheets and slides keep their layout, fonts, colours, tables, pictures and charts. Because the conversion happens without Microsoft Office, missing fonts are replaced by similar ones, page breaks can shift a little, and complex embedded objects may look slightly different.",
      },
    ],
  },
  {
    id: "help",
    title: "When something goes wrong",
    faqs: [
      {
        q: "A big file is slow or the page seems stuck.",
        a: "Your device is doing all the work, so large files depend on its memory and speed. Close other heavy tabs, and for a large batch of images try smaller groups.",
      },
      {
        q: "The camera doesn’t work in Scan to PDF.",
        a: "Check that your browser has permission to use the camera for this site (look for the camera icon in the address bar). If it still won’t start, choose photos you’ve already taken instead.",
      },
      {
        q: "The converted file looks different from the original.",
        a: "The document is redrawn without the program that made it, so unusual fonts or embedded objects can shift. Where a tool offers page size or margin settings, adjusting them often helps.",
      },
      {
        q: "HTML to PDF is missing images or styles.",
        a: "Images and stylesheets that your HTML links to on other websites are fetched by your browser from those sites, and some sites don’t allow it. Styles written inside the HTML file always work.",
      },
    ],
  },
];

const ALL_FAQS = FAQ_GROUPS.flatMap((g) => g.faqs);

export default function FAQ() {
  return (
    <>
      <JsonLd data={[faqPageLd(ALL_FAQS), breadcrumbLd(BREADCRUMBS)]} />
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-20 sm:px-6 sm:pt-6 sm:pb-28">
          <Breadcrumbs items={BREADCRUMBS} />

          <header className="mt-6 max-w-3xl">
            <h1 className="text-4xl leading-[1.04] font-black text-ink [font-stretch:115%] sm:text-6xl">
              Questions and answers
            </h1>
            <p className="mt-4 max-w-[60ch] text-base text-ink-2 sm:text-lg">
              How the tools work, what they accept, and why your files stay on your device.
            </p>
          </header>

          <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-12">
            <nav aria-label="FAQ sections" className="lg:col-span-3">
              <ul role="list" className="flex flex-wrap gap-2 lg:sticky lg:top-20 lg:flex-col lg:gap-0 lg:border-l lg:border-rule">
                {FAQ_GROUPS.map((g) => (
                  <li key={g.id}>
                    <a
                      href={`#${g.id}`}
                      className="target inline-flex items-center rounded-md border border-rule bg-card px-3 text-sm font-semibold text-ink-2 hover:border-ink hover:text-ink lg:rounded-none lg:border-0 lg:bg-transparent lg:py-1.5 lg:pl-4"
                    >
                      {g.title}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>

            <div className="flex flex-col gap-14 lg:col-span-9">
              {FAQ_GROUPS.map((group) => (
                <section key={group.id} id={group.id} aria-labelledby={`${group.id}-heading`} className="scroll-mt-20">
                  <h2
                    id={`${group.id}-heading`}
                    className="text-2xl font-extrabold text-ink [font-stretch:110%] sm:text-3xl"
                  >
                    {group.title}
                  </h2>
                  <div className="mt-4 divide-y divide-rule border-y border-rule">
                    {group.faqs.map((faq) => (
                      <details key={faq.q} className="group">
                        <summary className="target flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-base font-bold text-ink [&::-webkit-details-marker]:hidden">
                          {faq.q}
                          <ArrowRight
                            aria-hidden
                            className="size-4 shrink-0 text-ink-3 transition-transform group-open:rotate-90"
                          />
                        </summary>
                        <p className="max-w-[68ch] pb-5 text-ink-2">{faq.a}</p>
                      </details>
                    ))}
                  </div>
                </section>
              ))}

              <section aria-labelledby="more-heading" className="border-t-2 border-ink pt-8">
                <h2 id="more-heading" className="text-2xl font-extrabold text-ink [font-stretch:110%]">
                  Didn’t find your answer?
                </h2>
                <p className="mt-2 max-w-[60ch] text-ink-2">
                  The quickest way to find out is to try a tool with a file. The{" "}
                  <Link href="/privacy" className="font-semibold text-ink underline underline-offset-4">
                    privacy page
                  </Link>{" "}
                  has the full detail on what happens to your files.
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <ButtonLink href="/tools">See all tools</ButtonLink>
                  <ButtonLink href="/features" variant="secondary">
                    What the tools can do
                  </ButtonLink>
                </div>
              </section>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
