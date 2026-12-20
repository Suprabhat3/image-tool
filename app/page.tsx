import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import JsonLd from "@/components/JsonLd";
import { FaqSection } from "@/components/ToolPageLayout";
import { Stamp } from "@/components/ui/Stamp";
import FolderStack from "@/components/site/FolderStack";
import DropRouter from "@/components/site/DropRouter";
import FileCabinet from "@/components/site/FileCabinet";
import ProofSection from "@/components/site/ProofSection";
import IntentLinks from "@/components/IntentLinks";
import { imageTools, pdfTools, getCategoryPage } from "@/lib/tools-config";
import { buildPageMetadata, collectionPageLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Free Image & PDF Tools That Never Upload Your Files",
  description:
    "Compress and resize images, convert to PDF, merge, split and compress PDFs. Free tools that run in your browser: no uploads, no sign-up, no watermark.",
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
    q: "Are my files uploaded anywhere?",
    a: "No. The tools run in your browser tab. Your file is read from your device, worked on in the page’s memory, and the result is saved straight to your downloads. It is never sent to a server.",
  },
  {
    q: "How can this be free with no limits?",
    a: "Your own device does the work, so there are no servers processing files and nothing to charge for. There’s no account, no daily limit and no watermark.",
  },
  {
    q: "Do I need to sign up or install anything?",
    a: "No. Open a tool and choose a file. It works in any up-to-date browser on a phone, tablet or computer.",
  },
  {
    q: "Does it work on my phone?",
    a: "Yes. Every tool works in a phone browser. iPhone photos (HEIC) are converted automatically, and Scan to PDF can use your camera.",
  },
  {
    q: "Is there a file size limit?",
    a: "There’s no fixed limit. Because the work happens on your device, very large files or big batches depend on its memory and may take longer on an older phone.",
  },
];

const STAMP_LINES = ["Received", "on this device", "Never uploaded"];

export default function Home() {
  const imageCategory = getCategoryPage("/image-tools")!;
  const pdfCategory = getCategoryPage("/pdf-tools")!;

  return (
    <>
      <JsonLd data={[collectionPageLd(imageCategory, imageTools), collectionPageLd(pdfCategory, pdfTools)]} />
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        {/* First viewport: the promise, then the open folder to drop into. */}
        <section
          aria-labelledby="home-heading"
          className="mx-auto w-full max-w-6xl overflow-x-clip px-4 pt-4 pb-6 sm:px-6 sm:pt-12 lg:pt-16"
        >
          <div className="grid gap-6 sm:gap-10 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="lg:col-span-5">
              <h1
                id="home-heading"
                className="text-[2rem] leading-[1.04] font-black text-ink font-stretch-115% sm:text-5xl lg:text-[3.4rem]"
              >
                Your paperwork, handled right here. Nothing gets sent away.
              </h1>
              <p className="mt-3 max-w-[42ch] text-base text-ink-2 sm:mt-5 sm:text-xl">
                Free tools for images and PDFs that work inside your browser.
              </p>
              {/* The three promises, typed like entries on a form. */}
              <ul
                role="list"
                className="mt-4 flex flex-wrap gap-x-5 gap-y-1.5 font-type text-sm font-bold uppercase tracking-wide text-ink sm:mt-6"
              >
                {["No sign-up", "No upload", "No watermark"].map((item) => (
                  <li key={item} className="flex items-center gap-2">
                    <span aria-hidden="true" className="size-2 rotate-45 bg-stamp" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="relative lg:col-span-7">
              <FolderStack frontTab="Any file">
                <DropRouter
                  accept={["any"]}
                  hint="Images, PDFs, Word, Excel, PowerPoint and more. We’ll show the tools that fit."
                />
              </FolderStack>
              {/* The privacy stamp, pressed across the folder's bottom edge. */}
              <div className="pointer-events-none absolute right-3 bottom-0 z-10 translate-y-1/2 sm:right-6">
                <Stamp lines={STAMP_LINES} size="sm" rotate={-8} animate className="sm:hidden" />
                <Stamp lines={STAMP_LINES} size="md" rotate={-7} animate className="hidden sm:inline-flex" />
              </div>
            </div>
          </div>
        </section>

        {/* The file cabinet: every tool, searchable. */}
        <div className="mx-auto w-full max-w-6xl px-4 pt-16 sm:px-6 sm:pt-24">
          <FileCabinet
            heading="Every tool, in its drawer"
            headingId="cabinet-heading"
            intro="Already know what you need? Go straight to the tool."
          />
        </div>

        <div className="mx-auto w-full max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
          <IntentLinks title="Popular jobs" slugs={["compress-image-to-100kb","heic-to-jpg","jpg-to-pdf","resize-photo-for-passport","compress-image-to-50kb","png-to-jpg","compress-pdf-to-1mb","delete-pages-from-pdf"]} />
        </div>

        <div className="mx-auto w-full max-w-6xl px-4 pt-20 sm:px-6 sm:pt-28">
          <ProofSection />
        </div>

        <div className="mx-auto w-full max-w-3xl px-4 pt-20 pb-20 sm:px-6 sm:pt-28 sm:pb-28">
          <FaqSection faqs={HOME_FAQS} />
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
