import type { Metadata } from "next";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import { Stamp } from "@/components/ui/Stamp";
import FileCabinet from "@/components/site/FileCabinet";

export const metadata: Metadata = {
  title: "Page not found",
  robots: { index: false, follow: true },
};

export default function NotFound() {
  return (
    <>
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto w-full max-w-6xl px-4 pt-10 pb-20 sm:px-6 sm:pt-16 sm:pb-28">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="max-w-2xl">
              <h1 className="text-4xl leading-[1.04] font-black text-ink [font-stretch:115%] sm:text-6xl">
                We couldn’t find that page
              </h1>
              <p className="mt-4 max-w-[56ch] text-base text-ink-2 sm:text-lg">
                The link may be old or mistyped. The tool you want is probably below: filter by what you need to do, or
                open a drawer.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link
                  href="/image-tools"
                  className="target inline-flex items-center rounded-md bg-image px-4 font-semibold text-white hover:bg-[#245739]"
                >
                  Image tools
                </Link>
                <Link
                  href="/pdf-tools"
                  className="target inline-flex items-center rounded-md bg-pdf px-4 font-semibold text-white hover:bg-[#1c4177]"
                >
                  PDF tools
                </Link>
                <Link
                  href="/"
                  className="target inline-flex items-center rounded-md border border-rule-strong bg-card px-4 font-semibold text-ink hover:border-ink"
                >
                  Home
                </Link>
              </div>
            </div>
            <Stamp lines={["Not on file"]} size="lg" rotate={-5} className="self-start sm:self-center" />
          </div>

          <div className="mt-14 sm:mt-20">
            <FileCabinet heading="Every tool" headingId="cabinet-heading" />
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
