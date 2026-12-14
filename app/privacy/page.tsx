import React from "react";
import Link from "next/link";
import SiteNav from "@/components/SiteNav";
import SiteFooter from "@/components/SiteFooter";
import Breadcrumbs from "@/components/Breadcrumbs";
import JsonLd from "@/components/JsonLd";
import { ButtonLink } from "@/components/ui/Button";
import { buildPageMetadata, breadcrumbLd } from "@/lib/seo";

export const metadata = buildPageMetadata({
  title: "Privacy — Your Files Never Leave Your Device",
  description:
    "TinyTools privacy policy: files are processed in your browser and never uploaded or stored. No accounts, no advertising or tracking scripts. What happens, and what doesn’t.",
  keywords: ["private image tool", "no upload pdf tools", "privacy first file tools", "client-side processing privacy"],
  path: "/privacy",
});

const BREADCRUMBS = [
  { name: "Home", href: "/" },
  { name: "Privacy", href: "/privacy" },
];

const AT_A_GLANCE = [
  { label: "Your files uploaded", value: "Never" },
  { label: "Your files stored by us", value: "Never" },
  { label: "Account needed", value: "No" },
  { label: "Advertising or tracking scripts", value: "None" },
  { label: "Watermarks", value: "None" },
];

const LINK = "font-semibold text-ink underline underline-offset-4";

const SECTIONS: { id: string; title: string; body: React.ReactNode }[] = [
  {
    id: "files",
    title: "Your files stay on your device",
    body: (
      <>
        <p>
          When you use a tool, your file is not sent over the internet. Opening a tool page downloads a small program to
          your browser, and that program does the work (reading, compressing, converting, merging) using your
          device’s own processor and memory, inside the browser’s security sandbox.
        </p>
        <p>
          When you press Download, the browser saves the result from the page’s memory into your downloads folder.
          Closing the tab releases everything. There’s no cloud copy to store, leak or “delete after 24 hours”.
        </p>
      </>
    ),
  },
  {
    id: "network",
    title: "What does travel over the internet",
    body: (
      <>
        <p>
          The pages themselves and the tools’ code come to you from our server. Some tools load extra code from our site when
          they start, such as the PDF reader behind page previews or the iPhone photo converter. In every case this is
          code coming to your device; your file is not part of the request.
        </p>
        <p>
          One exception you control: if you convert HTML that links to images or stylesheets on other websites, your
          browser fetches those from the sites you linked, as it would for any web page.
        </p>
      </>
    ),
  },
  {
    id: "check",
    title: "Check it yourself",
    body: (
      <p>
        Open your browser’s developer tools (F12 on Windows, ⌘ ⌥ I on a Mac), choose the Network tab, and run any tool
        with a file. You’ll see the page fetching its own code, but no request that carries your file, however large it
        is.
      </p>
    ),
  },
  {
    id: "collect",
    title: "What we don’t collect",
    body: (
      <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-rule-strong">
        <li>Your files, file names or what’s in them. They never reach us.</li>
        <li>Accounts, emails, passwords or phone numbers. There’s nothing to sign up for.</li>
        <li>Payment details. Everything is free.</li>
        <li>Your location, contacts, or anything on your device beyond the file you choose to open in a tool.</li>
      </ul>
    ),
  },
  {
    id: "storage",
    title: "Cookies, local storage and logs",
    body: (
      <>
        <p>
          The site doesn’t set advertising or tracking cookies and runs no analytics scripts. A couple of tools keep a
          small setting in your browser’s local storage, such as whether you’ve already seen the first-time tip in the
          image editor. It contains no personal data, never leaves your browser, and you can clear it in your
          browser’s site settings.
        </p>
        <p>
          Like any website, the server that delivers the pages may keep standard technical logs of page requests (for
          example, the address a request came from and the page asked for). These logs never include your files.
        </p>
      </>
    ),
  },
  {
    id: "contact",
    title: "Questions",
    body: (
      <p>
        If anything here is unclear, or you think the site behaves differently from what’s described, get in touch via{" "}
        <a href="https://suprabhat.site" target="_blank" rel="noopener noreferrer" className={LINK}>
          suprabhat.site
        </a>
        . If this policy changes in a meaningful way, the date at the top of this page will change too.
      </p>
    ),
  },
];

export default function Privacy() {
  return (
    <>
      <JsonLd data={breadcrumbLd(BREADCRUMBS)} />
      <SiteNav />

      <main id="main" tabIndex={-1} className="outline-none">
        <div className="mx-auto w-full max-w-5xl px-4 pt-4 pb-20 sm:px-6 sm:pt-6 sm:pb-28">
          <Breadcrumbs items={BREADCRUMBS} />

          <header className="mt-6 max-w-3xl">
            <h1 className="text-4xl leading-[1.04] font-black text-ink [font-stretch:115%] sm:text-6xl">
              Privacy: your files never leave your device
            </h1>
            <p className="mt-4 max-w-[60ch] text-base text-ink-2 sm:text-lg">
              Here is what happens, and what never happens, when you use these tools.
            </p>
            <p className="mt-3 font-type text-sm text-ink-3">Last updated 14 December 2026</p>
          </header>

          <div className="mt-10 grid gap-10 lg:mt-14 lg:grid-cols-12 lg:gap-12">
            <aside aria-labelledby="glance-heading" className="lg:col-span-4">
              <div className="rounded-lg border border-rule bg-card p-5 shadow-paper lg:sticky lg:top-20">
                <h2 id="glance-heading" className="text-lg font-extrabold text-ink [font-stretch:110%]">
                  At a glance
                </h2>
                <dl className="mt-3 divide-y divide-rule border-y border-rule">
                  {AT_A_GLANCE.map((row) => (
                    <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
                      <dt className="text-sm text-ink-2">{row.label}</dt>
                      <dd className="font-type text-sm font-bold uppercase text-ink">{row.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </aside>

            <div className="flex flex-col gap-12 lg:col-span-8">
              {SECTIONS.map((s) => (
                <section key={s.id} aria-labelledby={`${s.id}-heading`}>
                  <h2 id={`${s.id}-heading`} className="text-2xl font-extrabold text-ink [font-stretch:110%] sm:text-3xl">
                    {s.title}
                  </h2>
                  <div className="mt-3 flex max-w-[68ch] flex-col gap-4 text-ink-2">{s.body}</div>
                </section>
              ))}

              <section aria-labelledby="try-heading" className="flex flex-col items-start gap-4 border-t-2 border-ink pt-8">
                <h2 id="try-heading" className="text-2xl font-extrabold text-ink [font-stretch:110%]">
                  See for yourself
                </h2>
                <p className="max-w-[60ch] text-ink-2">
                  Pick any tool and watch the Network tab while it works. More answers are in the{" "}
                  <Link href="/faq" className={LINK}>
                    FAQ
                  </Link>
                  .
                </p>
                <ButtonLink href="/tools">See all tools</ButtonLink>
              </section>
            </div>
          </div>
        </div>
      </main>

      <SiteFooter />
    </>
  );
}
